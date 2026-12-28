import { googlePointMetadata } from '../../maps/googlePoint';
import { requireSupabase } from '../../../lib/supabase';

export const WORK_BASE_LABEL = 'TaskHero work base';

export type WorkBase = {
  id: string;
  user_id: string;
  label: string;
  address_line1: string;
  city: string;
  state: string;
  latitude: number;
  longitude: number;
  instructions?: string | null;
  googleMapsUrl?: string;
  googleMapsEmbedUrl?: string;
};

export type WorkBaseInput = Pick<WorkBase, 'address_line1' | 'city' | 'state' | 'latitude' | 'longitude' | 'googleMapsUrl' | 'googleMapsEmbedUrl'>;

export function validCoordinates(point: { latitude: unknown; longitude: unknown } | null | undefined): point is { latitude: number; longitude: number } {
  return !!point && typeof point.latitude === 'number' && Number.isFinite(point.latitude) && Math.abs(point.latitude) <= 90
    && typeof point.longitude === 'number' && Number.isFinite(point.longitude) && Math.abs(point.longitude) <= 180;
}

export async function loadWorkBase(userId: string): Promise<WorkBase | null> {
  const result = await requireSupabase().from('addresses')
    .select('id,user_id,label,address_line1,city,state,latitude,longitude,instructions')
    .eq('user_id', userId).is('business_id', null).eq('label', WORK_BASE_LABEL)
    .order('created_at', { ascending: false }).limit(1);
  if (result.error) throw new Error(result.error.message);
  const row = result.data?.[0];
  if (!row) return null;
  const base = { ...row, ...restoreLinks(row.instructions), latitude: Number(row.latitude), longitude: Number(row.longitude) } as WorkBase;
  return base;
}

export async function saveWorkBase(userId: string, input: WorkBaseInput): Promise<WorkBase> {
  const address_line1 = input.address_line1.trim();
  const city = input.city.trim();
  const state = input.state.trim();
  if (!address_line1 || !city || !state) throw new Error('Enter the address, city and state for your work base.');
  if (!validCoordinates(input)) throw new Error('Choose a valid map pin or current GPS location.');
  const existing = await loadWorkBase(userId);
  const clean = googlePointMetadata({ google_maps_url: input.googleMapsUrl, google_maps_embed_url: input.googleMapsEmbedUrl });
  const notes = (existing?.instructions ?? '').split('\n').filter(line => !line.startsWith('[Taskro Google Maps] ') && !line.startsWith('[Taskro Google Embed] '));
  if (clean.googleMapsUrl) notes.push('[Taskro Google Maps] ' + clean.googleMapsUrl);
  if (clean.googleMapsEmbedUrl) notes.push('[Taskro Google Embed] ' + clean.googleMapsEmbedUrl);
  const values = { instructions: notes.join('\n').trim() || null, label: WORK_BASE_LABEL, address_line1, city, state, latitude: input.latitude, longitude: input.longitude };
  const client = requireSupabase();
  const result = existing
    ? await client.from('addresses').update(values).eq('id', existing.id).eq('user_id', userId).is('business_id', null)
      .select('id,user_id,label,address_line1,city,state,latitude,longitude,instructions').single()
    : await client.from('addresses').insert({ ...values, user_id: userId, business_id: null })
      .select('id,user_id,label,address_line1,city,state,latitude,longitude,instructions').single();
  if (result.error) throw new Error(result.error.message);
  if (!result.data) throw new Error('The server did not return your saved work base.');
  const base = { ...result.data, ...restoreLinks(result.data.instructions), latitude: Number(result.data.latitude), longitude: Number(result.data.longitude) } as WorkBase;
  if (!validCoordinates(base) || base.user_id !== userId) throw new Error('The saved work base could not be verified.');
  return base;
}

function restoreLinks(instructions: unknown) {
  if (typeof instructions !== 'string') return {};
  return googlePointMetadata({ google_maps_url: instructions.match(/^\[Taskro Google Maps\] (.+)$/m)?.[1], google_maps_embed_url: instructions.match(/^\[Taskro Google Embed\] (.+)$/m)?.[1] });
}

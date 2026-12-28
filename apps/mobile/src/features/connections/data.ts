import { requireSupabase } from '../../lib/supabase';

export type Role = 'customer' | 'hero';
export type Status = 'pending' | 'accepted' | 'declined' | 'blocked';
export type Connection = { id: string; customer_id: string; hero_id: string; requested_by: string; status: Status; created_at: string; updated_at: string };
export type Person = { id: string; full_name: string; role: string; status: string; avatar_path?: string | null };
export type Hero = { user_id: string; bio: string | null; rating_average: number; rating_count: number; completed_tasks: number; kyc_status: string };
export type DirectMessage = { id: string; connection_id: string; sender_id: string; body: string; client_message_id: string; created_at: string };

async function rows<T>(query: PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T[]> {
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data ?? []) as T[];
}

export async function viewer(role: Role) {
  const client = requireSupabase();
  const { data, error } = await client.auth.getUser();
  if (error) throw new Error(error.message);
  if (!data.user) throw new Error('Sign in to view connections.');
  const profiles = await rows<Person>(client.from('profiles').select('id,full_name,role,status,avatar_path').eq('id', data.user.id).limit(1));
  const profile = profiles[0];
  if (!profile || profile.role !== role) throw new Error(`A ${role === 'hero' ? 'TaskHero' : 'customer'} account is required.`);
  return profile;
}

export async function listConnections(role: Role) {
  const me = await viewer(role);
  const client = requireSupabase();
  const connections = await rows<Connection>(client.from('hero_connections').select('id,customer_id,hero_id,requested_by,status,created_at,updated_at').eq(role === 'hero' ? 'hero_id' : 'customer_id', me.id).order('updated_at', { ascending: false }).limit(100));
  const ids = [...new Set(connections.map(item => role === 'hero' ? item.customer_id : item.hero_id))];
  const people = ids.length ? await rows<Person>(client.from('profiles').select('id,full_name,role,status,avatar_path').in('id', ids)) : [];
  return { me, connections, people: new Map(people.map(person => [person.id, person])) };
}

export async function discoverHeroes() {
  const me = await viewer('customer');
  if (me.status !== 'active') throw new Error('Your account must be active to send enquiries.');
  const client = requireSupabase();
  const heroes = await rows<Hero>(client.from('hero_profiles').select('user_id,bio,rating_average,rating_count,completed_tasks,kyc_status').order('completed_tasks', { ascending: false }).limit(100));
  if (!heroes.length) return [] as { hero: Hero; person: Person }[];
  const people = await rows<Person>(client.from('profiles').select('id,full_name,role,status,avatar_path').in('id', heroes.map(hero => hero.user_id)).eq('role', 'hero').eq('status', 'active'));
  const byId = new Map(people.map(person => [person.id, person]));
  return heroes.filter(hero => byId.has(hero.user_id)).map(hero => ({ hero, person: byId.get(hero.user_id)! }));
}

export async function requestFriend(heroId: string) {
  const me = await viewer('customer');
  if (me.status !== 'active') throw new Error('Your account must be active to send enquiries.');
  const client = requireSupabase();
  const [hero] = await rows<Hero>(client.from('hero_profiles').select('user_id,bio,rating_average,rating_count,completed_tasks,kyc_status').eq('user_id', heroId).limit(1));
  const [person] = await rows<Person>(client.from('profiles').select('id,full_name,role,status,avatar_path').eq('id', heroId).eq('role', 'hero').eq('status', 'active').limit(1));
  if (!hero || !person) throw new Error('This TaskHero is not available for requests.');
  const { error } = await client.from('hero_connections').insert({ customer_id: me.id, hero_id: heroId, requested_by: me.id, status: 'pending' });
  if (error) throw new Error(error.code === '23505' ? 'You already have a request or conversation with this TaskHero. Check your enquiries above.' : error.message);
}

export async function respondToRequest(connectionId: string, status: 'accepted' | 'declined') {
  const me = await viewer('hero');
  const { data, error } = await requireSupabase().from('hero_connections').update({ status }).eq('id', connectionId).eq('hero_id', me.id).eq('status', 'pending').select('id');
  if (error) throw new Error(error.message);
  if (!data?.length) throw new Error('This request is no longer pending.');
}

export async function blockConnection(role: Role, connectionId: string) {
  const me = await viewer(role);
  const { data, error } = await requireSupabase().from('hero_connections').update({ status: 'blocked' })
    .eq('id', connectionId).eq(role === 'hero' ? 'hero_id' : 'customer_id', me.id).eq('status', 'accepted').select('id');
  if (error) throw new Error(error.message);
  if (!data?.length) throw new Error('This connection is no longer active.');
}

export async function loadChat(role: Role, connectionId: string) {
  const me = await viewer(role);
  const client = requireSupabase();
  const [connection] = await rows<Connection>(client.from('hero_connections').select('id,customer_id,hero_id,requested_by,status,created_at,updated_at').eq('id', connectionId).eq(role === 'hero' ? 'hero_id' : 'customer_id', me.id).limit(1));
  if (!connection) throw new Error('Connection not found.');
  const partnerId = role === 'hero' ? connection.customer_id : connection.hero_id;
  const [partner] = await rows<Person>(client.from('profiles').select('id,full_name,role,status,avatar_path').eq('id', partnerId).limit(1));
  return { me, connection, partner, messages: [] as DirectMessage[] };
}


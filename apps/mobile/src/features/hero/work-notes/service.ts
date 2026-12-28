import { requireSupabase } from '../../../lib/supabase';
import { normalizeWorkNotes, type HeroWorkNote } from './model';

export async function readHeroWorkNotes(taskId: string): Promise<HeroWorkNote | null> {
  const { data, error } = await requireSupabase().from('task_hero_work_notes')
    .select('task_id,body,updated_by,updated_at,version').eq('task_id', taskId).maybeSingle();
  if (error) throw new Error(error.message);
  return data as HeroWorkNote | null;
}

export async function saveHeroWorkNotes(taskId: string, body: string, expectedVersion: number): Promise<HeroWorkNote> {
  const { data, error } = await requireSupabase().rpc('save_task_hero_work_notes', {
    p_task_id: taskId, p_body: normalizeWorkNotes(body), p_expected_version: expectedVersion,
  });
  if (error?.code === '40001') throw new Error('These work notes changed elsewhere. Your draft is still here. Copy it, then cancel and reopen the editor to load the latest notes.');
  if (error) throw new Error(error.message);
  if (!data) throw new Error('Work notes were not saved. Please try again.');
  return data as HeroWorkNote;
}

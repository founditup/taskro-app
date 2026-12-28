import { requireSupabase } from '../../lib/supabase';
export type TaskPerson = { task_id: string; full_name: string; avatar_path: string | null };
export async function taskChatPeople(ids: string[]): Promise<TaskPerson[]> {
  if (!ids.length) return [];
  const result = await requireSupabase().rpc('task_chat_people', { p_task_ids: ids.slice(0, 100) });
  if (result.error) throw new Error(result.error.message);
  return result.data || [];
}

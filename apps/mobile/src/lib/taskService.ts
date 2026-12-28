import type { TaskSummary } from '@/data';

import { requireSupabase } from './supabase';

export type DataSource = 'supabase';
export type ServiceResult<T> = { data: T; source: DataSource };

/** Read actual task rows visible to the authenticated user through RLS. */
export async function listTasks(): Promise<ServiceResult<readonly TaskSummary[]>> {
  const supabase = requireSupabase();
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError) throw new Error(`Unable to load tasks: ${authError.message}`);
  if (!auth.user) throw new Error('Sign in to load tasks.');

  const { data, error } = await supabase.from('tasks').select('id,task_number,category_id,title,status,scheduled_for,customer_budget_paise,created_at').order('created_at', { ascending: false }).limit(20);
  if (error) throw new Error(`Unable to load tasks: ${error.message}`);

  return { data: (data ?? []) as readonly TaskSummary[], source: 'supabase' };
}

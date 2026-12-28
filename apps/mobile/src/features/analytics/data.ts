import { requireSupabase } from '../../lib/supabase';
import { analyticsWindow, type AnalyticsRole, type AnalyticsTask } from './model';

export async function loadTaskAnalytics(role: AnalyticsRole) {
  const client = requireSupabase();
  const { data: auth, error: authError } = await client.auth.getUser();
  if (authError) throw new Error(authError.message);
  if (!auth.user) throw new Error('Sign in to see your insights.');
  const userId = auth.user.id;
  const { data: profile, error } = await client.from('profiles').select('role').eq('id', userId).single();
  if (error) throw new Error(error.message);
  if (profile?.role !== role) throw new Error(`Sign in with your ${role === 'hero' ? 'TaskHero' : 'customer'} account to see these insights.`);

  const refreshedAt = new Date();
  const { start, end } = analyticsWindow(180, refreshedAt);
  const tasks: AnalyticsTask[] = [];
  const pageSize = 500;
  for (let offset = 0; ; offset += pageSize) {
    const result = await client.from('tasks')
      .select('id,created_at,status,expires_at,categories(name)')
      .eq(role === 'hero' ? 'assigned_hero_id' : 'customer_id', userId)
      .gte('created_at', start.toISOString()).lt('created_at', end.toISOString())
      .order('created_at', { ascending: false }).order('id', { ascending: false })
      .range(offset, offset + pageSize - 1);
    if (result.error) throw new Error(result.error.message);
    const page = result.data ?? [];
    tasks.push(...page.map(task => ({ ...task, categories: Array.isArray(task.categories) ? task.categories[0] ?? null : task.categories })) as AnalyticsTask[]);
    if (page.length < pageSize) break;
  }
  return { tasks, refreshedAt };
}

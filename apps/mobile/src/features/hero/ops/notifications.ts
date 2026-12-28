import { requireSupabase } from '../../../lib/supabase';
import { checked } from '../live';

export type HeroNotification = {
  id: number;
  title: string | null;
  body: string | null;
  data: Record<string, unknown> | null;
  created_at: string;
  read_at: string | null;
};

export async function heroNotifications(userId: string): Promise<HeroNotification[]> {
  const result = await requireSupabase().from('notifications')
    .select('id,title,body,data,created_at,read_at')
    .eq('user_id', userId)
    .eq('channel', 'in_app')
    .order('created_at', { ascending: false })
    .limit(30);
  return checked(result) as HeroNotification[];
}

export async function markHeroNotificationRead(userId: string, id: number) {
  const { error } = await requireSupabase().from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('user_id', userId)
    .eq('id', id)
    .is('read_at', null);
  if (error) throw new Error(error.message);
}

export function notificationTaskId(data: Record<string, unknown> | null): string | null {
  const value = data?.task_id;
  return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value) ? value : null;
}

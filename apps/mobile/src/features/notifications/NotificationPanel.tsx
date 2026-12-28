import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../lib/auth';
import { requireSupabase } from '../../lib/supabase';
import { useLive } from '../hero/components/LiveUI';
import { isUuid } from '../calls/signaling';
import { colors as c } from '../customer/theme';
type Notice = { id: number; title: string | null; body: string | null; data: Record<string, unknown> | null; created_at: string; read_at: string | null };
export function notificationHref(data: Notice['data'], hero: boolean): string | null {
  const base = hero ? '/hero' : '/(customer)';
  if (typeof data?.connection_id === 'string' && isUuid(data.connection_id)) return `${base}/direct-chat?connection=${data.connection_id}`;
  if (typeof data?.call_id === 'string' && isUuid(data.call_id)) return `/call?callId=${data.call_id}`;
  if (typeof data?.conversation_id === 'string' && isUuid(data.conversation_id)) return `${base}/${hero ? 'chat' : 'messages'}?conversation=${data.conversation_id}`;
  if (typeof data?.task_id === 'string' && isUuid(data.task_id)) return hero ? `/hero/task?taskId=${data.task_id}` : `/(customer)/track?id=${data.task_id}`;
  return null;
}
export function NotificationBell() {
  const { profile } = useAuth(), id = profile?.id;
  const state = useLive(useCallback(async () => {
    if (!id) return 0;
    const result = await requireSupabase().from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', id).eq('channel', 'in_app').is('read_at', null);
    if (result.error) throw result.error; return result.count || 0;
  }, [id]), { pollMs: 8000, ...(id ? { notificationUserId: id } : {}) });
  return <Pressable accessibilityRole="button" accessibilityLabel="Open notifications" onPress={() => router.push((profile?.role === 'hero' ? '/hero/notifications' : '/(customer)/notifications') as Href)} style={{ padding: 10, minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="notifications-outline" size={23} color={c.green}/>{!!state.data && <View style={{ position: 'absolute', right: 1, top: 0, borderRadius: 12, backgroundColor: c.green, paddingHorizontal: 5 }}><Text style={{ color: '#fff', fontSize: 10 }}>{state.data > 99 ? '99+' : state.data}</Text></View>}</Pressable>;
}
export function NotificationPanel() {
  const { profile } = useAuth(), id = profile?.id, [busy, setBusy] = useState<number | null>(null), [error, setError] = useState('');
  const state = useLive(useCallback(async () => {
    if (!id) return [] as Notice[];
    const result = await requireSupabase().from('notifications').select('id,title,body,data,created_at,read_at').eq('user_id', id).eq('channel', 'in_app').order('created_at', { ascending: false }).limit(100);
    if (result.error) throw result.error; return (result.data || []) as Notice[];
  }, [id]), { pollMs: 5000, ...(id ? { notificationUserId: id } : {}) });
  async function open(notice: Notice) {
    if (busy !== null || !id) return; setBusy(notice.id); setError('');
    try {
      const result = await requireSupabase().from('notifications').update({ read_at: new Date().toISOString() }).eq('user_id', id).eq('id', notice.id);
      if (result.error) throw result.error;
      await state.reload(true); const href = notificationHref(notice.data, profile?.role === 'hero'); if (href) router.push(href as Href);
    } catch { setError('Could not open this update. Please retry.'); }
    finally { setBusy(null); }
  }
  return <View style={{ flex: 1, backgroundColor: '#f5f8f5' }}><View style={{ padding: 20, flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: '#fff' }}><Pressable accessibilityRole="button" accessibilityLabel="Back from notifications" onPress={() => router.back()} style={{ minHeight: 44, justifyContent: 'center' }}><Ionicons name="arrow-back" size={24} color={c.ink}/></Pressable><View><Text style={{ fontSize: 24, color: c.ink, fontWeight: '700' }}>Notifications</Text><Text style={{ color: c.muted, fontSize: 12 }}>Calls, messages and task updates</Text></View></View><ScrollView contentContainerStyle={{ padding: 18, gap: 12, flexGrow: 1 }}>
    {state.loading && !state.data ? <ActivityIndicator color={c.green}/> : null}{state.error || error ? <View><Text accessibilityRole="alert" style={{ color: c.danger }}>{error || state.error}</Text><Pressable accessibilityRole="button" onPress={() => void state.reload()}><Text style={{ padding: 12, color: c.green }}>Retry loading notifications</Text></Pressable></View> : null}
    {state.data?.map(notice => <Pressable key={notice.id} accessibilityRole="button" accessibilityLabel={`Open notification: ${notice.title || 'Taskro update'}`} disabled={busy !== null} onPress={() => void open(notice)} style={{ padding: 16, borderRadius: 18, borderWidth: 1, borderColor: notice.read_at ? c.line : '#abd7b8', backgroundColor: '#fff', gap: 9 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}><Ionicons name={notice.data?.kind === 'video' ? 'videocam-outline' : notice.data?.kind === 'voice' ? 'call-outline' : 'notifications-outline'} size={22} color={c.green}/><Text style={{ flex: 1, color: c.ink, fontWeight: '700', fontSize: 15 }}>{notice.title || 'Taskro update'}</Text>{!notice.read_at && <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.green }}/>}</View>{notice.body ? <Text style={{ color: c.muted, fontSize: 13, lineHeight: 20 }}>{notice.body}</Text> : null}<Text style={{ color: c.muted, fontSize: 10 }}>{new Date(notice.created_at).toLocaleString('en-IN')}</Text><Text style={{ color: c.green, fontWeight: '600', fontSize: 12 }}>{busy === notice.id ? 'Opening…' : notificationHref(notice.data, profile?.role === 'hero') ? notice.data?.task_id ? 'Open task →' : 'Open conversation →' : 'Mark as read'}</Text></Pressable>)}
    {!state.loading && !state.error && !state.data?.length && <Text style={{ color: c.muted, textAlign: 'center', padding: 30 }}>No notifications yet. Incoming calls and updates will appear here.</Text>}
  </ScrollView></View>;
}

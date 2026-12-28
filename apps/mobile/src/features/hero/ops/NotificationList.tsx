import { useCallback } from 'react';
import { router, type Href } from 'expo-router';
import { Text, View } from 'react-native';
import { Button, Card, Pill, SectionTitle } from '../components/HeroUI';
import { ActionError, LoadState, Notice, ui, useAction, useLive } from '../components/LiveUI';
import { heroNotifications, markHeroNotificationRead, notificationTaskId } from './notifications';

export function NotificationList({ userId, onTask, onCall, limit }: { userId: string; onTask: (id: string) => void; onCall?: (id: string) => void; limit?: number }) {
  const load = useCallback(() => heroNotifications(userId), [userId]);
  const state = useLive(load, { pollMs: 5000, notificationUserId: userId });
  const action = useAction();
  const unread = state.data?.filter(item => !item.read_at).length ?? 0;
  return <>
    <SectionTitle title={`Notifications${unread ? ` · ${unread} unread` : ''}`} action="Refresh" onAction={() => void state.reload(true)} />
    <LoadState loading={state.loading && !state.data} error={state.error} reload={state.reload} />
    <ActionError error={action.error} />
    {limit && state.data && state.data.length > limit ? <Button variant="ghost" label="View all notifications" onPress={() => router.push("/hero/notifications")}/> : null}
    {state.data?.length === 0 && !state.loading && <Notice title="All caught up">Task and account updates will appear here.</Notice>}
    {state.data?.slice(0, limit).map(item => {
      const taskId = notificationTaskId(item.data);
      const callId = item.data?.call_id;
      const connection = item.data?.connection_id;
      return <Card key={item.id}><View style={ui.stack}>
        <View style={ui.row}><Pill label={item.read_at ? 'Read' : 'New'} tone={item.read_at ? 'neutral' : 'blue'} /><Text style={ui.copy}>{new Date(item.created_at).toLocaleString('en-IN')}</Text></View>
        <Text style={ui.title}>{item.title || 'TaskHero update'}</Text>
        {item.body ? <Text style={ui.copy}>{item.body}</Text> : null}
        {typeof connection === "string" ? <Button compact label="Open conversation" onPress={() => router.push((`/hero/direct-chat?connection=${encodeURIComponent(connection)}`) as Href)} /> : null}
        {taskId ? <Button compact variant="secondary" label="Open task" onPress={() => onTask(taskId)} /> : null}
        {taskId && typeof item.data?.conversation_id === 'string' ? <Button compact label="Open messages" onPress={() => router.push((`/hero/chat?taskId=${encodeURIComponent(taskId)}`) as Href)} /> : null}
        {onCall && typeof callId === 'string' && typeof item.data?.kind === 'string' ? <Button compact label="Open call" onPress={() => onCall(callId)} /> : null}
        {!item.read_at && <Button compact variant="ghost" disabled={action.busy} label={action.busy ? 'Saving…' : 'Mark as read'} onPress={() => void action.run(async () => { await markHeroNotificationRead(userId, item.id); await state.reload(true); })} />}
      </View></Card>;
    })}
  </>;
}

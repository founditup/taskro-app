import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useGlobalSearchParams, usePathname, type Href } from 'expo-router';
import { CallPulse } from './CallPulse';
import { useCallTone } from './useCallTone';
import { taskChatPeople } from '../profile/people';
import { useAuth } from '../../lib/auth';
import { requireSupabase } from '../../lib/supabase';
import { colors } from '../customer/theme';
import { finishConnectionCall, pendingConnectionCalls } from './connectionSignaling';
import { endTaskCall } from './signaling';

type Invite = { id: string; kind: 'voice' | 'video'; connection?: string; title: string; created: string; name?: string; avatar_path?: string | null | undefined };
export function IncomingCalls() {
  const { profile } = useAuth(), pathname = usePathname(), params = useGlobalSearchParams<{ connection?: string; callId?: string }>();
  const [invite, setInvite] = useState<Invite | null>(null), [error, setError] = useState('');
  const busy = useRef(false), skipped = useRef(new Set<string>());
  const owner = profile?.id;
  const refresh = useCallback(async () => {
    if (!owner || busy.current) return;
    busy.current = true;
    try {
      const db = requireSupabase();
      const [direct, tasks] = await Promise.all([
        pendingConnectionCalls(owner),
        db.from('call_sessions').select('id,kind,created_at,task_id').eq('status', 'ringing').neq('caller_id', owner).is('ended_at', null).gt('created_at', new Date(Date.now() - 60000).toISOString()).order('created_at', { ascending: false }).limit(5),
      ]);
      if (tasks.error) throw tasks.error;
      const [people, taskPeople] = await Promise.all([
        direct.length ? db.from('profiles').select('id,full_name,avatar_path').in('id', direct.map(call => call.caller_id)) : Promise.resolve({ data: [], error: null }),
        taskChatPeople((tasks.data || []).map(call => call.task_id)).catch(() => []),
      ]);
      const options: Invite[] = [...direct.map(call => {
        const person = people.data?.find(person => person.id === call.caller_id);
        return { id: call.id, kind: call.kind, connection: call.connection_id, name: person?.full_name || 'Taskro connection', avatar_path: person?.avatar_path, title: `${person?.full_name || 'Your connection'} is calling`, created: call.created_at };
      }), ...(tasks.data || []).map(call => {
        const person = taskPeople.find(person => person.task_id === call.task_id);
        return { id: call.id, kind: call.kind as 'voice' | 'video', name: person?.full_name || 'Task partner', avatar_path: person?.avatar_path, title: `${person?.full_name || 'Your task partner'} is calling`, created: call.created_at };
      })];
      setInvite(options.sort((a, b) => Date.parse(b.created) - Date.parse(a.created)).find(item => !skipped.current.has(item.id)) || null);
    } catch { /* The open conversation also polls; do not expose raw database errors over the app. */ }
    finally { busy.current = false; }
  }, [owner]);
  useEffect(() => {
    if (!owner) return;
    void refresh(); const timer = setInterval(() => { if (AppState.currentState === 'active') void refresh(); }, 2500);
    const db = requireSupabase(), room = db.channel(`incoming-calls:${owner}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'connection_calls' }, () => void refresh())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'call_sessions' }, () => void refresh()).subscribe();
    const active = AppState.addEventListener('change', state => { if (state === 'active') void refresh(); });
    return () => { clearInterval(timer); active.remove(); void db.removeChannel(room); };
  }, [owner, refresh]);
  const alreadyOpen = invite?.connection ? params.connection === invite.connection && (pathname.endsWith('/direct-chat') || pathname === '/peer-room') : pathname === '/call';
  const { unlock, soundBlocked } = useCallTone(invite && !alreadyOpen ? 'incoming' : 'idle');
  const dismiss = () => { if (invite) { skipped.current.add(invite.id); if (skipped.current.size > 30) skipped.current.delete(skipped.current.values().next().value!); } setInvite(null); setError(''); };
  if (!invite || alreadyOpen) return null;
  return <Modal visible={!!invite && !alreadyOpen} transparent animationType="fade" onRequestClose={dismiss}><View style={s.overlay}><View style={s.card}><CallPulse name={invite.name || "Task partner"} path={invite.avatar_path} size={80}/><Text style={s.title}>Incoming {invite?.kind} call</Text><Text style={s.detail}>{invite?.title}</Text><Text style={s.detail}>Answer to join the call. Your microphone and camera stay off until you accept.</Text>{soundBlocked ? <Text style={s.detail}>Incoming call sound is unavailable. You can still answer the call.</Text> : null}{error ? <Text accessibilityRole="alert" style={{ color: colors.danger }}>{error}</Text> : null}<View style={s.row}><Pressable accessibilityRole="button" accessibilityLabel="Decline incoming call" style={[s.button, { backgroundColor: '#fae7e4' }]} onPress={() => { if (!invite) return; void (invite.connection ? finishConnectionCall(invite.id, true) : endTaskCall(invite.id)).then(dismiss).catch(() => setError('Could not decline. Please retry.')); }}><Text style={{ color: colors.danger }}>Decline</Text></Pressable><Pressable accessibilityRole="button" accessibilityLabel="Answer incoming call" style={s.button} onPress={() => { if (!invite) return; void unlock(); const href = invite.connection ? `${profile?.role === 'hero' ? '/hero' : '/(customer)'}/direct-chat?connection=${invite.connection}&answerCall=${invite.id}` : `/call?callId=${invite.id}&answer=1`; dismiss(); router.push(href as Href); }}><Text style={{ color: colors.white, fontWeight: '700' }}>Answer</Text></Pressable></View></View></View></Modal>;
}
const s = StyleSheet.create({ overlay: { flex: 1, backgroundColor: '#0c261bcc', justifyContent: 'center', alignItems: 'center', padding: 24 }, card: { width: '100%', maxWidth: 360, padding: 24, backgroundColor: '#fff', borderRadius: 24, gap: 16, alignItems: 'center' }, title: { color: colors.ink, fontSize: 22, fontWeight: '700' }, detail: { color: colors.muted, fontSize: 13, lineHeight: 20, textAlign: 'center' }, row: { flexDirection: 'row', gap: 12, width: '100%' }, button: { flex: 1, minHeight: 48, padding: 12, justifyContent: 'center', alignItems: 'center', borderRadius: 14, backgroundColor: colors.green } });

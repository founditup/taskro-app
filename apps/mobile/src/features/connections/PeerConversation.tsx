import { useCallback, useEffect, useRef, useState } from 'react';
import { Image, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Avatar } from '../profile/Avatar';
import { FullscreenConnectionCall } from '../calls/FullscreenConnectionCall';
import { useCallTone } from '../calls/useCallTone';
import { colors as c, font } from '../customer/theme';
import { loadChat, type Role } from './data';
import { ConnectionPeer, type PeerCall } from './peer';
import { requestNativeMedia } from './mediaAccess';
import { requireSupabase } from '../../lib/supabase';
import { messageId } from '../chat/attachments';
import { loadConnectionMessages, prepareConnectionAttachment, sendConnectionMessage, type ConnectionAttachment, type ConnectionMessage } from './chat';

type NativeWindow = Window & { ReactNativeWebView?: { postMessage: (value: string) => void } };
function back() {
  const bridge = (window as NativeWindow).ReactNativeWebView;
  if (bridge) bridge.postMessage(JSON.stringify({ type: 'taskro-close-peer' })); else router.back();
}
export default function PeerConversation({ role }: { role: Role }) {
  const params = useLocalSearchParams<{ connection?: string; answerCall?: string }>();
  const id = typeof params.connection === 'string' ? params.connection : '';
  const engine = useRef<ConnectionPeer | null>(null);
  const [name, setName] = useState(role === 'hero' ? 'Customer' : 'TaskHero');
  const [avatar, setAvatar] = useState<string | null>(null);
  const [status, setStatus] = useState('Opening secure conversation…');
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [messages, setMessages] = useState<ConnectionMessage[]>([]);
  const [owner, setOwner] = useState('');
  const [approved, setApproved] = useState(false);
  const [attachment, setAttachment] = useState<ConnectionAttachment | null>(null);
  const selected = useRef<ConnectionAttachment | null>(null);
  const pending = useRef<{ signature: string; id: string } | null>(null);
  const refreshMessages = useRef<() => Promise<void>>(async () => {});
  const [draft, setDraft] = useState('');
  const [revision, setRevision] = useState(0);
  const [call, setCall] = useState<PeerCall>('idle');
  const [activeCallId, setActiveCallId] = useState<string | null>(null);
  const [kind, setKind] = useState<'voice' | 'video'>('voice');
  const [local, setLocal] = useState<MediaStream | null>(null);
  const [remote, setRemote] = useState<MediaStream | null>(null);
  const [muted, setMuted] = useState(false);
  const [camera, setCamera] = useState(true);
  const tone = useCallTone(call);
  const answeredIntent = useRef<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [uploading, setUploading] = useState(false);
  const recorder = useRef<MediaRecorder | null>(null);
  const recordPending = useRef(false);
  const recordStream = useRef<MediaStream | null>(null);
  const recordTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const fileInput = useRef<HTMLInputElement>(null);
  const scroll = useRef<ScrollView>(null);
  const alive = useRef(false);
  const safe = async (work: () => void | Promise<void>) => {
    setError(''); try { await work(); } catch (cause) { setError(cause instanceof Error ? cause.message : 'The action could not be completed.'); }
  };
  useFocusEffect(useCallback(() => {
    let current = true; alive.current = true;
    setMessages([]); setReady(false); setApproved(false); setAttachment(null); setRecording(false); setError(''); setStatus('Opening conversation…');
    const stopRecording = () => {
      clearTimeout(recordTimer.current);
      if (recorder.current?.state === 'recording') { recorder.current.onstop = null; recorder.current.stop(); }
      recordStream.current?.getTracks().forEach(track => track.stop()); recordStream.current = null;
    };
    const verify = async (initial = false) => {
      const chat = await loadChat(role, id);
      if (!current) return;
      if (chat.connection.status !== 'accepted' || chat.me.status !== 'active' || chat.partner?.status !== 'active') throw new Error('This conversation requires an active, accepted connection.');
      setApproved(true); setOwner(chat.me.id); setName(chat.partner.full_name); setAvatar(chat.partner.avatar_path || null);
      const history = await loadConnectionMessages(id);
      if (current) setMessages(history);
      if (initial) {
        setName(chat.partner.full_name);
        const peer = new ConnectionPeer(id, chat.me.id, chat.partner.id, {
          status: value => current && setStatus(value.includes('Live P2P') ? 'Online · available for calls' : value.includes('Waiting') || value.includes('disconnected') ? 'Messages saved · calls when online' : value), ready: value => current && setReady(value), error: value => current && setError(value),
          call: (state, selected, callId) => { if (current) { setCall(state); setActiveCallId(callId || null); setKind(selected); (window as NativeWindow).ReactNativeWebView?.postMessage(JSON.stringify({ type: 'taskro-connection-call', id: state === 'idle' ? null : callId })); if (state === 'idle') { setMuted(false); setCamera(true); } } },
          streams: (own, other) => { if (current) { setLocal(own); setRemote(other); } },
        }); engine.current = peer;
        try { await peer.join(); }
        catch { if (current) { setReady(false); setStatus('Messages saved · calls unavailable'); } }
      }
    };
    const failed = (cause: unknown) => { if (current) { stopRecording(); engine.current?.dispose(); engine.current = null; setReady(false); setApproved(false); setStatus('Conversation unavailable'); setError(cause instanceof Error ? cause.message : 'Unable to verify this connection.'); } };
    refreshMessages.current = async () => { const history = await loadConnectionMessages(id); if (current) setMessages(history); };
    void verify(true).catch(failed);
    const timer = setInterval(() => { void verify().catch(failed); }, 5000);
    const channel = requireSupabase().channel(`connection-history:${id}:${role}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'direct_messages', filter: `connection_id=eq.${id}` }, () => { void refreshMessages.current().catch(() => {}); }).subscribe();
    return () => { current = false; alive.current = false; clearInterval(timer); stopRecording(); engine.current?.dispose(); engine.current = null; void requireSupabase().removeChannel(channel); selected.current && URL.revokeObjectURL(selected.current.preview); selected.current = null; };
  // Revision is a deliberate retry nonce that restarts the secure room.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role, id, revision]));
  useEffect(() => {
    const update = (event: Event) => {
      const detail = (event as CustomEvent).detail;
      if (typeof detail?.access_token === 'string' && typeof detail?.refresh_token === 'string') void requireSupabase().auth.setSession({ access_token: detail.access_token, refresh_token: detail.refresh_token }).then(({ error }) => { if (error && alive.current) setError('Your session could not refresh. Reopen the conversation.'); });
    };
    window.addEventListener('taskro-native-session', update);
    return () => window.removeEventListener('taskro-native-session', update);
  }, []);
  useEffect(() => {
    if (call === 'incoming' && params.answerCall === activeCallId && answeredIntent.current !== params.answerCall) {
      answeredIntent.current = params.answerCall;
      void safe(() => engine.current?.answerCall());
    }
  // The invitation ID is consumed only once; the engine verifies its call record.
  }, [call, params.answerCall, activeCallId]);
  async function attach(file?: File) {
    if (!file || !approved) return;
    chooseAttachment(prepareConnectionAttachment(file));
  }
  function pick(kind: 'image' | 'video' | 'audio') {
    if (!fileInput.current) return;
    fileInput.current.accept = kind === 'image' ? 'image/png,image/jpeg,image/webp' : kind === 'video' ? 'video/mp4,video/webm' : 'audio/mpeg,audio/mp4,audio/aac,audio/wav,audio/ogg,audio/webm';
    fileInput.current.click();
  }
  function chooseAttachment(value: ConnectionAttachment | null) {
    if (selected.current) URL.revokeObjectURL(selected.current.preview);
    selected.current = value; setAttachment(value); pending.current = null;
  }
  async function send() {
    if (!approved || uploading || (!draft.trim() && !attachment)) return;
    setUploading(true);
    try {
      const signature = `${draft.trim()}:${attachment?.id || ''}`;
      if (pending.current?.signature !== signature) pending.current = { signature, id: messageId() };
      await sendConnectionMessage({ connectionId: id, owner, id: pending.current.id, text: draft, attachment });
      setDraft(''); chooseAttachment(null); pending.current = null;
      await refreshMessages.current();
    } finally { if (alive.current) setUploading(false); }
  }
  async function record() {
    if (recording) { recorder.current?.stop(); return; }
    if (recordPending.current) return;
    if (typeof MediaRecorder === 'undefined') throw new Error('Audio recording is not supported here. Use Attach audio to select a file.');
    recordPending.current = true;
    let stream: MediaStream;
    try { await requestNativeMedia(false); stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    finally { recordPending.current = false; }
    if (!alive.current) { stream.getTracks().forEach(track => track.stop()); return; }
    recordStream.current = stream;
    const mime = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'].find(type => MediaRecorder.isTypeSupported(type));
    let instance: MediaRecorder;
    try { instance = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined); }
    catch (cause) { stream.getTracks().forEach(track => track.stop()); recordStream.current = null; throw cause; }
    const parts: Blob[] = [];
    recorder.current = instance;
    instance.ondataavailable = event => { if (event.data.size) parts.push(event.data); };
    instance.onstop = () => {
      clearTimeout(recordTimer.current); stream.getTracks().forEach(track => track.stop()); recordStream.current = null;
      if (!alive.current) return; setRecording(false);
      const audio = new Blob(parts, { type: instance.mimeType.split(';')[0] || 'audio/webm' });
      void safe(() => chooseAttachment(prepareConnectionAttachment(audio)));
    };
    instance.start(); setRecording(true); recordTimer.current = setTimeout(() => instance.stop(), 60000);
  }
  return <SafeAreaView style={s.safe}>
    <View style={s.header}><Pressable accessibilityRole="button" accessibilityLabel="Back to connections" onPress={back} style={s.icon}><Ionicons name="arrow-back" size={22} color={c.ink}/></Pressable><Avatar name={name} path={avatar} size={34}/><View style={{ flex: 1, minWidth: 0 }}><Text numberOfLines={1} style={s.name}>{name}</Text><Text style={s.status}>{status}</Text></View><Pressable accessibilityRole="button" accessibilityLabel="Voice call" disabled={!approved || call !== 'idle' || recording} style={s.headerCall} onPress={() => void safe(async () => { await tone.unlock(); if (!ready) throw new Error('Call signaling is reconnecting. Try again in a moment.'); await engine.current?.startCall('voice'); })}><Ionicons name="call-outline" size={23} color={c.green}/></Pressable><Pressable accessibilityRole="button" accessibilityLabel="Video call" disabled={!approved || call !== 'idle' || recording} style={s.headerCall} onPress={() => void safe(async () => { await tone.unlock(); if (!ready) throw new Error('Call signaling is reconnecting. Try again in a moment.'); await engine.current?.startCall('video'); })}><Ionicons name="videocam-outline" size={24} color={c.green}/></Pressable></View>
    <FullscreenConnectionCall phase={call} kind={kind} name={name} avatar={avatar} local={local} remote={remote} muted={muted} camera={camera} soundBlocked={tone.soundBlocked} unlockSound={tone.unlock} onAnswer={() => void safe(() => engine.current?.answerCall())} onEnd={() => engine.current?.stopCall()} onMute={() => { engine.current?.mute(!muted); setMuted(!muted); }} onCamera={() => { engine.current?.camera(!camera); setCamera(!camera); }}/>
    <ScrollView ref={scroll} contentContainerStyle={s.messages} onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}>
      <Text style={s.historyNote}>Messages and audio are saved for your approved connection. Taskro support may review them when needed.</Text>
      {!messages.length && <View style={s.empty}><Image source={require('../../../assets/ui-lime/chat-empty.png')} style={{ width: 180, height: 160 }} resizeMode="contain" accessibilityLabel="Chat bubbles illustration" /><Text style={s.emptyTitle}>Start a conversation.</Text><Text style={s.emptyText}>Send a message or voice note. They can read it when they return.</Text></View>}
      {messages.map(item => <View key={item.id} style={[s.bubble, item.sender_id === owner && s.mine]}>{item.kind === 'video' && item.url ? <video src={item.url} controls playsInline preload="metadata" aria-label="Video message" style={{ maxWidth: '100%', maxHeight: 240, borderRadius: 10 }}/> : item.kind === 'voice' && item.url ? <audio src={item.url} controls preload="metadata" aria-label="Audio message" style={{ maxWidth: '100%', height: 38 }}/> : item.kind === 'image' && item.url ? <img src={item.url} alt="Image shared by your connection" style={{ maxWidth: '100%', maxHeight: 240, borderRadius: 10 }}/> : null}{item.body ? <Text style={[s.message, item.sender_id === owner && { color: c.white }]}>{item.body}</Text> : null}{item.mediaError ? <Text style={s.message}>{item.mediaError}</Text> : null}<Text style={[s.time, item.sender_id === owner && { color: '#d9f0e0' }]}>{new Date(item.created_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</Text></View>)}
      {error ? <Text accessibilityRole="alert" style={s.error}>{error}</Text> : null}
      {!ready && approved && <Pressable accessibilityRole="button" onPress={() => setRevision(value => value + 1)}><Text style={s.reconnect}>Reconnect calls</Text></Pressable>}
      {!ready && <Text style={s.network}>Call signaling is reconnecting. Saved messages and audio still work.</Text>}
    </ScrollView>
    {attachment && <View style={s.attachmentPreview}>{attachment.kind === 'video' ? <video src={attachment.preview} controls playsInline aria-label="Video preview" style={{ maxWidth: '80%', maxHeight: 150 }}/> : attachment.kind === 'voice' ? <audio src={attachment.preview} controls aria-label="Voice message preview" style={{ width: '80%', height: 38 }}/> : <img src={attachment.preview} alt="Photo preview" style={{ width: 80, height: 70, objectFit: 'cover', borderRadius: 10 }}/>}<Pressable accessibilityRole="button" accessibilityLabel="Remove attachment" onPress={() => chooseAttachment(null)} style={s.headerCall}><Ionicons name="close" size={22} color={c.muted}/></Pressable></View>}
    {approved && <View style={s.mediaTools}>{(role === 'customer' ? [
      ['Ask for details', 'Hi! Could you tell me about your experience and availability for this task?'],
      ['Ask for a quote', 'Could you share a quote, including what is covered and how long the task would take?'],
    ] : [
      ['Ask about the task', 'Could you share the task details, location and when you need it done?'],
      ['Discuss price', 'I can help with this task. Let’s confirm the scope, timing and price before you book.'],
    ]).map(([label, message]) => <Pressable key={label} accessibilityRole="button" disabled={uploading || recording} style={s.mediaTool} onPress={() => setDraft(message || '')}><Text style={s.toolText}>{label}</Text></Pressable>)}</View>}
    <View style={s.mediaTools}>{(['image', 'video', 'audio'] as const).map(kind => <Pressable key={kind} accessibilityRole="button" accessibilityLabel={`Attach ${kind === 'image' ? 'photo' : kind}`} disabled={!approved || uploading || recording} onPress={() => pick(kind)} style={s.mediaTool}><Ionicons name={kind === 'image' ? 'image-outline' : kind === 'video' ? 'videocam-outline' : 'musical-notes-outline'} size={19} color={c.green}/><Text style={s.toolText}>{kind === 'image' ? 'Photo' : kind === 'video' ? 'Video' : 'Audio'}</Text></Pressable>)}</View>
    <View style={s.composer}><Pressable accessibilityRole="button" accessibilityLabel="Attach audio or photo" disabled={!approved || uploading || recording} onPress={() => fileInput.current?.click()} style={s.headerCall}><Ionicons name="attach-outline" size={24} color={c.green}/></Pressable><TextInput accessibilityLabel="Message" placeholder={recording ? 'Recording voice note…' : 'Message…'} value={draft} onChangeText={setDraft} maxLength={5000} editable={approved && !uploading && !recording} multiline style={s.input}/><Pressable accessibilityRole="button" accessibilityLabel={recording ? 'Stop recording' : 'Record audio'} disabled={!approved || (call !== 'idle' && !recording) || uploading} onPress={() => void safe(record)} style={s.headerCall}><Ionicons name={recording ? 'stop-circle' : 'mic-outline'} size={24} color={recording ? c.danger : c.green}/></Pressable><Pressable accessibilityRole="button" accessibilityLabel="Send message" disabled={!approved || uploading || (!draft.trim() && !attachment)} onPress={() => void safe(send)} style={[s.send, (!approved || uploading || (!draft.trim() && !attachment)) && s.disabled]}><Ionicons name="send" size={19} color={c.ink}/></Pressable></View>
    <Text style={s.fileHint}>{recording ? 'Recording · tap stop to preview, then send' : 'Photos, videos & audio up to 10 MB · tap mic to record'}</Text>
    <input ref={fileInput} type="file" accept="video/mp4,video/webm,audio/mpeg,audio/mp4,audio/aac,audio/wav,audio/ogg,audio/webm,image/png,image/jpeg,image/webp" style={{ display: 'none' }} onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; void safe(() => attach(file)); }}/>
  </SafeAreaView>;
}
const s = StyleSheet.create({
  mediaTools: { flexDirection: 'row', gap: 8, paddingHorizontal: 12, paddingTop: 7, backgroundColor: c.white }, mediaTool: { minHeight: 44, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 12, backgroundColor: c.mint }, toolText: { color: c.green, fontSize: 12, fontWeight: '600' }, fileHint: { fontSize: 9, textAlign: 'center', color: c.muted, backgroundColor: c.white, paddingBottom: 6 },
  safe: { flex: 1, backgroundColor: c.white }, header: { backgroundColor: c.white, padding: 12, gap: 4, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderColor: c.line }, icon: { minWidth: 36, minHeight: 44, justifyContent: 'center' }, headerCall: { width: 40, minHeight: 44, justifyContent: 'center', alignItems: 'center' },
  name: { fontFamily: font, fontSize: 16, fontWeight: '700', color: c.ink }, status: { fontFamily: font, fontSize: 10, color: c.green, marginTop: 4 },
  historyNote: { fontFamily: font, fontSize: 10, lineHeight: 16, color: c.muted, textAlign: 'center', marginBottom: 14 }, time: { fontFamily: font, fontSize: 9, color: c.muted, textAlign: 'right', marginTop: 5 }, attachmentPreview: { padding: 10, backgroundColor: c.white, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, reconnect: { fontFamily: font, color: c.green, fontSize: 12, textAlign: 'center', padding: 12 },
  privacy: { margin: 12, padding: 12, flexDirection: 'row', gap: 8, borderRadius: 12, backgroundColor: c.mint }, privacyText: { flex: 1, fontFamily: font, fontSize: 11, lineHeight: 17, color: c.black },
  tools: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 12, paddingVertical: 8 }, control: { minHeight: 44, flexDirection: 'row', gap: 6, alignItems: 'center', borderRadius: 12, paddingHorizontal: 12, backgroundColor: c.mint }, controlText: { fontFamily: font, fontSize: 11, fontWeight: '600', color: c.green }, disabled: { opacity: .4 },
  messages: { flexGrow: 1, padding: 16, gap: 12 }, empty: { alignItems: 'center', paddingVertical: 30, gap: 12 }, emptyTitle: { fontFamily: font, fontSize: 28, letterSpacing: -1, fontWeight: '800', color: c.ink, textAlign: 'center' }, emptyText: { fontFamily: font, fontSize: 13, lineHeight: 20, color: c.muted, textAlign: 'center' },
  bubble: { backgroundColor: c.white, borderRadius: 16, borderBottomLeftRadius: 4, padding: 12, maxWidth: '90%', alignSelf: 'flex-start' }, mine: { backgroundColor: c.green, borderBottomLeftRadius: 16, borderBottomRightRadius: 4, alignSelf: 'flex-end' }, message: { color: c.ink, fontFamily: font, fontSize: 14, lineHeight: 21 },
  error: { fontFamily: font, color: c.danger, fontSize: 13, lineHeight: 19 }, network: { fontFamily: font, color: c.muted, fontSize: 10, lineHeight: 16 },
  composer: { backgroundColor: c.white, margin: 8, borderRadius: 28, padding: 6, borderWidth: 1, borderColor: c.line, flexDirection: 'row', alignItems: 'flex-end', gap: 2 }, input: { fontFamily: font, flex: 1, borderRadius: 22, backgroundColor: c.white, borderWidth: 1, borderColor: '#DCE2D8', padding: 12, minHeight: 44, maxHeight: 100, fontSize: 14, color: c.ink }, send: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: c.lime },
  callPanel: { margin: 12, padding: 12, gap: 12, borderRadius: 16, borderWidth: 1, borderColor: c.line }, callTitle: { fontFamily: font, fontSize: 17, fontWeight: '700', color: c.ink }, videoRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
});

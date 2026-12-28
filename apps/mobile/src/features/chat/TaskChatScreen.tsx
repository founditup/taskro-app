import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, KeyboardAvoidingView, Modal, Platform, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams, type Href } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';
import { colors, font } from '../customer/theme';
import { Header } from '../customer/ui';
import { MediaPlayer } from '../hero/quoteMedia';
import { useLive } from '../hero/components/LiveUI';
import { ChatProfile } from './ChatProfile';
import { messageId, pickChatAttachment, type ChatAttachment } from './attachments';
import { loadTaskChat, sendTaskMessage, type ChatRole } from './data';
import { InboxScreen } from './InboxScreen';
import { VoiceRecorder } from './VoiceRecorder';

export function TaskChatScreen(props: { role: ChatRole; taskId?: string | undefined; onBack?: (() => void) | undefined }) {
  const params = useLocalSearchParams<{ task?: string | string[]; conversation?: string | string[] }>();
  const initialConversation = Array.isArray(params.conversation) ? params.conversation[0] : params.conversation;
  const task = props.taskId ?? (Array.isArray(params.task) ? params.task[0] : params.task);
  if (!task && !initialConversation) return <InboxScreen role={props.role}/>;
  return <TaskChatContent key={`${props.role}:${task ?? ''}:${initialConversation ?? ''}`} role={props.role} taskId={task} initialConversation={initialConversation} onBack={props.onBack} />;
}

function TaskChatContent({ role, taskId: task, initialConversation, onBack }: { role: ChatRole; taskId: string | undefined; initialConversation: string | undefined; onBack: (() => void) | undefined }) {
  const [selected, setSelected] = useState<string | undefined>(initialConversation);
  const [draft, setDraft] = useState('');
  const [attachment, setAttachment] = useState<ChatAttachment | null>(null);
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState(false);
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const pending = useRef<{ signature: string; id: string } | null>(null);
  const state = useLive(useCallback(() => loadTaskChat(role, task, selected), [role, task, selected]), { pollMs: 15000 });
  const data = state.data;
  const conversationId = data?.current?.id;
  const currentTaskId = data?.task?.id;
  const reload = state.reload;
  useEffect(() => () => { if (Platform.OS === 'web' && attachment?.asset.uri.startsWith('blob:')) URL.revokeObjectURL(attachment.asset.uri); }, [attachment]);
  useFocusEffect(useCallback(() => {
    if (!supabase || !conversationId) return;
    const channel = supabase.channel(`task-chat-${conversationId}-${role}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages', filter: `conversation_id=eq.${conversationId}` }, () => void reload(true))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'call_sessions', filter: `task_id=eq.${currentTaskId}` }, () => void reload(true)).subscribe();
    return () => { void supabase?.removeChannel(channel); };
  }, [conversationId, currentTaskId, role, reload]));
  const openCall = (kind: 'voice' | 'video', callId?: string) => {
    if (!data?.access.can_call || !data.task) { setError(data?.access.reason || 'Calls open once your TaskHero is selected and the payment requirement is met.'); return; }
    router.push((callId ? `/call?callId=${encodeURIComponent(callId)}` : `/call?taskId=${encodeURIComponent(data.task.id)}&kind=${kind}`) as Href);
  };
  const pick = async (kind: 'image' | 'voice' | 'video') => {
    if (busy || picking || !data?.access.can_chat) return;
    setPicking(true); setError('');
    try { const chosen = await pickChatAttachment(kind); if (chosen) setAttachment(chosen); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not select this file.'); }
    finally { setPicking(false); }
  };
  const send = async () => {
    if (!data?.current || !data.access.can_chat || busy || picking || recording || (!draft.trim() && !attachment)) return;
    setBusy(true); setError('');
    try {
      const signature = `${data.current.id}:${draft.trim()}:${attachment?.id ?? ''}`;
      if (pending.current?.signature !== signature) pending.current = { signature, id: messageId() };
      await sendTaskMessage({ role, owner: data.owner, conversationId: data.current.id, id: pending.current.id, body: draft, attachment });
      setDraft(''); setAttachment(null); pending.current = null;
      await reload(true);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Message could not be sent.'); }
    finally { setBusy(false); }
  };
  return <TaskChatView data={data} loading={state.loading} loadError={state.error} onRetry={()=>void reload(true)} draft={draft} setDraft={setDraft} attachment={attachment} setAttachment={setAttachment} busy={busy} picking={picking} recording={recording} error={error} setError={setError} photo={photo} setPhoto={setPhoto} task={task} selected={selected} onSelect={id=>{setDraft('');setAttachment(null);setError('');pending.current=null;setSelected(id);}} onBack={onBack} openCall={openCall} pick={kind=>void pick(kind)} onSend={()=>void send()} setRecording={setRecording}/>;
}
export function TaskChatView({data,loading=false,loadError='',onRetry,draft,setDraft,attachment,setAttachment,busy=false,picking=false,recording=false,error='',setError,photo,setPhoto,task,selected,onSelect,onBack,openCall,pick,onSend,setRecording}:{data:Awaited<ReturnType<typeof loadTaskChat>>|null;loading?:boolean;loadError?:string;onRetry:()=>void;draft:string;setDraft:(value:string)=>void;attachment:ChatAttachment|null;setAttachment:(file:ChatAttachment|null)=>void;busy?:boolean;picking?:boolean;recording?:boolean;error?:string;setError:(message:string)=>void;photo:string|null;setPhoto:(url:string|null)=>void;task?:string|undefined;selected?:string|undefined;onSelect:(id:string)=>void;onBack?:(()=>void)|undefined;openCall:(kind:'voice'|'video',callId?:string)=>void;pick:(kind:'image'|'voice'|'video')=>void;onSend:()=>void;setRecording:(value:boolean)=>void;}) {
  const scroll=useRef<ScrollView>(null);
  return <SafeAreaView style={s.safe}><KeyboardAvoidingView style={s.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <View style={s.header}><Header onBack={onBack} title={data?.current ? data.participant.name : 'Task messages'} subtitle={data?.task?.task_number || 'Your booked-task conversations'} action={data?.current ? <View style={s.callActions}><Pressable accessibilityRole="button" accessibilityLabel="Voice call" onPress={() => openCall('voice')} style={s.attach}><Ionicons name="call-outline" size={24} color={colors.green}/></Pressable><Pressable accessibilityRole="button" accessibilityLabel="Video call" onPress={() => openCall('video')} style={s.attach}><Ionicons name="videocam-outline" size={25} color={colors.green}/></Pressable></View> : onBack ? <Pressable accessibilityRole="button" accessibilityLabel="Back to tasks" onPress={onBack}><Ionicons name="close" size={20} color={colors.ink} /></Pressable> : undefined} /></View>
    <ScrollView ref={scroll} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled" onContentSizeChange={() => { if (data?.current && !draft && !attachment) scroll.current?.scrollToEnd({ animated: false }); }}>
      {loading && !data ? <ActivityIndicator color={colors.green} accessibilityLabel="Loading task messages" /> : null}
      {loadError ? <View style={s.notice}><Text accessibilityRole="alert" style={s.error}>{loadError}</Text><Pressable accessibilityRole="button" onPress={() => onRetry()}><Text style={s.link}>Try again</Text></Pressable></View> : null}
      {data && !data.current ? <>{(task || selected) ? <View style={s.notice}><Text style={s.noticeTitle}>Conversation not available yet</Text><Text style={s.detail}>Chat opens when a TaskHero is selected for this task.</Text></View> : null}{data.conversations.map(item => <Pressable key={item.id} accessibilityRole="button" onPress={() => { onSelect(item.id); }} style={s.conversation}><View style={s.conversationIcon}><Ionicons name="chatbubbles-outline" size={20} color={colors.green} /></View><View style={s.flex}><Text style={s.noticeTitle}>{data.tasks.find(entry => entry.id === item.task_id)?.title || 'Task conversation'}</Text><Text style={s.detail}>{item.closed_at ? 'Read-only conversation' : 'Open messages, photos and calls'}</Text></View><Ionicons name="chevron-forward" size={17} color={colors.muted} /></Pressable>)}{!data.conversations.length && !task ? <View style={s.empty}><Ionicons name="chatbubbles-outline" size={30} color={colors.green} /><Text style={s.noticeTitle}>Your next conversation starts here</Text><Text style={s.detail}>Choose a TaskHero quote or book a task to start chatting.</Text></View> : null}</> : null}
      {data?.current && data.task ? <>
        <ChatProfile participant={data.participant} taskTitle={data.task.title} taskNumber={data.task.task_number} />
        {data.incoming && data.incoming.caller_id !== data.owner ? <Pressable accessibilityRole="button" onPress={() => openCall(data.incoming!.kind, data.incoming!.id)} style={s.incoming}><Ionicons name="call" size={20} color={colors.green} /><View style={s.flex}><Text style={s.noticeTitle}>Incoming {data.incoming.kind} call</Text><Text style={s.detail}>Tap to answer</Text></View><Ionicons name="arrow-forward" size={18} color={colors.green} /></Pressable> : null}
        <Text style={s.privacy}><Ionicons name="lock-closed-outline" size={11} /> Only you and your task partner can use this conversation. Taskro support may review it to help resolve issues.</Text>
        {!data.messages.length ? <Text style={s.emptyText}>Say hello and confirm the details of your task.</Text> : null}
        {data.messages.map(message => {
          const mine = message.sender_id === data.owner;
          return <View key={message.id} style={[s.messageRow, mine && s.mineRow]}><View style={[s.bubble, mine && s.ownBubble, message.attachment_path && s.mediaBubble]}>
            {message.kind === 'image' && message.attachmentUrl ? <Pressable accessibilityRole="button" accessibilityLabel="Open shared photo" onPress={() => setPhoto(message.attachmentUrl!)}><Image accessibilityLabel="Shared task photo" source={{ uri: message.attachmentUrl }} resizeMode="cover" style={s.photo} /></Pressable> : null}
            {message.kind === 'voice' && message.attachmentUrl ? <View style={s.audio}><MediaPlayer media={{ id: String(message.id), kind: 'audio', url: message.attachmentUrl }} label="Shared audio file" /></View> : null}
            {message.kind === 'file' && message.attachmentUrl ? <View style={s.audio}><MediaPlayer media={{ id: String(message.id), kind: 'video', url: message.attachmentUrl }} label="Shared video" /></View> : null}
            {message.attachmentError ? <Text style={[s.messageText, mine && s.ownText]}>{message.attachmentError}</Text> : null}
            {message.body ? <Text style={[s.messageText, mine && s.ownText]}>{message.body}</Text> : null}
            {!message.body && !message.attachment_path ? <Text style={[s.messageText, mine && s.ownText]}>{message.kind === 'system' ? 'Task update' : 'Message'}</Text> : null}
            <Text style={[s.time, mine && s.ownTime]}>{new Date(message.created_at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</Text>
          </View></View>;
        })}
        {!data.access.can_chat ? <View style={s.notice}><Text style={s.detail}>{data.access.reason || 'This conversation is read-only.'}</Text></View> : null}
      </> : null}
    </ScrollView>
    {error ? <Text accessibilityRole="alert" style={s.sendError}>{error}</Text> : null}
    {data?.current && data.access.can_chat ? <View style={s.composerArea}>
      {attachment ? <View style={s.preview}><View style={s.flex}><Text numberOfLines={1} style={s.previewName}>{attachment.asset.name}</Text>{attachment.kind !== 'image' ? <MediaPlayer media={{ id: attachment.id, kind: attachment.kind === 'video' ? 'video' : 'audio', url: attachment.asset.uri }} label="Attachment preview"/> : <Image source={{ uri: attachment.asset.uri }} style={{ width: 60, height: 60 }}/>}</View><Pressable accessibilityRole="button" accessibilityLabel="Remove attachment" disabled={busy} onPress={() => setAttachment(null)}><Ionicons name="close-circle-outline" size={24} color={colors.muted} /></Pressable></View> : null}
      <View style={s.mediaTools}>{(['image', 'video', 'voice'] as const).map(kind => <Pressable key={kind} accessibilityRole="button" accessibilityLabel={`Attach ${kind === 'image' ? 'photo' : kind === 'voice' ? 'audio' : 'video'}`} disabled={busy || picking || recording} onPress={() => void pick(kind)} style={s.mediaTool}><Ionicons name={kind === 'image' ? 'image-outline' : kind === 'video' ? 'videocam-outline' : 'musical-notes-outline'} size={19} color={colors.green}/><Text style={s.toolText}>{kind === 'image' ? 'Photo' : kind === 'video' ? 'Video' : 'Audio'}</Text></Pressable>)}</View>
      <View style={s.composer}><TextInput accessibilityLabel="Message" placeholder={recording ? 'Recording voice note…' : attachment ? 'Add a caption…' : 'Write a message…'} editable={!busy && !picking && !recording} value={draft} onChangeText={setDraft} multiline maxLength={5000} style={s.input} /><VoiceRecorder disabled={busy || picking} onReady={setAttachment} onError={setError} onRecordingChange={setRecording}/><Pressable accessibilityRole="button" accessibilityLabel="Send message" disabled={busy || picking || recording || (!draft.trim() && !attachment)} onPress={() => onSend()} style={[s.send, (busy || picking || recording || (!draft.trim() && !attachment)) && s.disabled]}>{busy ? <ActivityIndicator color={colors.ink} size="small" /> : <Ionicons name="arrow-up" size={22} color={colors.ink} />}</Pressable></View>
      <Text style={s.fileHint}>{recording ? 'Recording · tap stop to preview, then send' : picking ? 'Selecting a file…' : 'Photos, videos & audio up to 10 MB · tap mic to record'}</Text>
    </View> : null}
    <Modal visible={!!photo} transparent onRequestClose={() => setPhoto(null)}><View style={s.photoModal}><Pressable accessibilityRole="button" accessibilityLabel="Close photo" onPress={() => setPhoto(null)} style={s.closePhoto}><Ionicons name="close" color="#FFF" size={28} /></Pressable>{photo ? <Image accessibilityLabel="Shared photo, expanded" source={{ uri: photo }} resizeMode="contain" style={s.expandedPhoto} /> : null}</View></Modal>
  </KeyboardAvoidingView></SafeAreaView>;
}

const s = StyleSheet.create({
  callActions: { flexDirection: 'row' }, mediaTools: { flexDirection: 'row', gap: 8 }, mediaTool: { minHeight: 44, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 12, backgroundColor: colors.mint }, toolText: { color: colors.green, fontSize: 12, fontWeight: '600' },
  flex: { flex: 1, minWidth: 0 }, safe: { flex: 1, backgroundColor: colors.white }, header: { paddingHorizontal: 16, paddingVertical: 8, backgroundColor: '#FFF', borderBottomWidth: 1, borderBottomColor: colors.line },
  content: { padding: 16, gap: 14, flexGrow: 1 }, notice: { backgroundColor: '#FFF', borderWidth: 1, borderColor: colors.line, borderRadius: 16, padding: 16, gap: 9 },
  noticeTitle: { fontFamily: font, color: colors.ink, fontSize: 14, fontWeight: '600', lineHeight: 21 }, detail: { fontFamily: font, color: colors.muted, fontSize: 11, lineHeight: 17 },
  link: { color: colors.green, fontWeight: '600', fontSize: 13 }, error: { color: colors.danger, fontSize: 13, lineHeight: 20 },
  conversation: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#FFF', borderWidth: 1, borderColor: colors.line, borderRadius: 16, padding: 16 }, conversationIcon: { height: 42, width: 42, borderRadius: 14, backgroundColor: colors.mint, alignItems: 'center', justifyContent: 'center' },
  incoming: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 16, backgroundColor: colors.mint, borderWidth: 1, borderColor: '#B7D9BF' },
  privacy: { fontFamily: font, fontSize: 10, color: colors.muted, textAlign: 'center', lineHeight: 16, paddingHorizontal: 15 },
  empty: { padding: 24, gap: 12, alignItems: 'center' }, emptyText: { color: colors.muted, textAlign: 'center', fontSize: 12, lineHeight: 20, marginVertical: 18 },
  messageRow: { alignItems: 'flex-start' }, mineRow: { alignItems: 'flex-end' }, bubble: { maxWidth: '88%', borderRadius: 17, borderBottomLeftRadius: 5, padding: 12, backgroundColor: '#FFF', borderWidth: 1, borderColor: colors.line, gap: 5 }, ownBubble: { backgroundColor: colors.green, borderColor: colors.green, borderBottomLeftRadius: 17, borderBottomRightRadius: 5 },
  mediaBubble: { width: '88%' }, messageText: { color: colors.ink, fontFamily: font, fontSize: 14, lineHeight: 21 }, ownText: { color: '#FFF' }, time: { color: colors.muted, fontSize: 9, alignSelf: 'flex-end', marginTop: 3 }, ownTime: { color: '#C6E0CF' },
  photo: { width: '100%', height: 190, borderRadius: 11 }, audio: { backgroundColor: '#FFF', borderRadius: 12, padding: 5, overflow: 'hidden' },
  composerArea: { padding: 10, gap: 6, backgroundColor: '#FFF', borderTopWidth: 1, borderTopColor: colors.line }, composer: { flexDirection: 'row', alignItems: 'center', gap: 3, borderWidth: 1, borderColor: colors.line, borderRadius: 28, padding: 5 }, attach: { width: 36, height: 44, alignItems: 'center', justifyContent: 'center' },
  input: { flex: 1, minWidth: 0, minHeight: 44, maxHeight: 115, backgroundColor: colors.white, borderWidth: 1, borderColor: '#DCE2D8', borderRadius: 24, paddingHorizontal: 12, paddingVertical: 12, fontSize: 14, color: colors.ink, fontFamily: font },
  send: { height: 42, width: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.lime, marginLeft: 4 }, disabled: { opacity: 0.4 },
  preview: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, backgroundColor: '#F2F7F2', borderRadius: 12 }, previewName: { color: colors.ink, fontSize: 12, fontWeight: '600' },
  sendError: { color: colors.danger, fontSize: 12, lineHeight: 18, backgroundColor: '#FFF4F2', padding: 12 }, fileHint: { fontSize: 9, textAlign: 'center', color: colors.muted },
  photoModal: { flex: 1, backgroundColor: '#0B1711F5', justifyContent: 'center', padding: 16 }, closePhoto: { alignSelf: 'flex-end', padding: 12 }, expandedPhoto: { width: '100%', flex: 1 },
});

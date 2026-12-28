import { useCallback, useEffect, useRef, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { requireSupabase } from '../../lib/supabase';
import { captureCallMedia, directRtcConfiguration, DIRECT_NETWORK_ERROR } from './directRtc';
import { CallPulse } from './CallPulse';
import { useCallTone } from './useCallTone';
import { taskChatPeople } from '../profile/people';
import {
  answerTaskCall, endTaskCall, getCall, getOpenTaskCall, getSignals, isOpen, isUuid,
  otherParticipant, sendSignal, startTaskCall,
  type CallKind, type CallSession, type CallSignal,
} from './signaling';

const POLL_MS = 2500;
type EmbeddedWindow = Window & { ReactNativeWebView?: { postMessage: (message: string) => void } };
function nativeMessage(value: object) { if (typeof window !== 'undefined') (window as EmbeddedWindow).ReactNativeWebView?.postMessage(JSON.stringify(value)); }

function message(error: unknown): string {
  if (error instanceof DOMException && error.name === 'NotAllowedError') return 'Microphone or camera access was denied. Allow access in your browser settings and retry.';
  if (error instanceof DOMException && error.name === 'NotFoundError') return 'The requested microphone or camera was not found.';
  return error instanceof Error ? error.message : 'The call could not continue. Please retry.';
}

function supported(): boolean {
  return typeof window !== 'undefined' && window.isSecureContext &&
    typeof RTCPeerConnection !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
}

function signalDescription(value: unknown, type: 'offer' | 'answer'): RTCSessionDescriptionInit {
  if (!value || typeof value !== 'object' || !('type' in value) || !('sdp' in value) ||
      value.type !== type || typeof value.sdp !== 'string') throw new Error('Invalid call description received.');
  return { type, sdp: value.sdp };
}

function signalCandidate(value: unknown): RTCIceCandidateInit {
  if (!value || typeof value !== 'object' || !('candidate' in value) || typeof value.candidate !== 'string')
    throw new Error('Invalid network candidate received.');
  const raw = value as Record<string, unknown>;
  return {
    candidate: raw.candidate as string,
    ...(typeof raw.sdpMid === 'string' ? { sdpMid: raw.sdpMid } : {}),
    ...(typeof raw.sdpMLineIndex === 'number' ? { sdpMLineIndex: raw.sdpMLineIndex } : {}),
    ...(typeof raw.usernameFragment === 'string' ? { usernameFragment: raw.usernameFragment } : {}),
  };
}

export default function CallScreen() {
  const params = useLocalSearchParams<{ taskId?: string | string[]; callId?: string | string[]; kind?: string; answer?: string | string[] }>();
  const preferredKind = params.kind === 'video' ? 'video' : 'voice';
  const embedded = typeof window !== 'undefined' && !!(window as EmbeddedWindow).ReactNativeWebView;
  const taskId = Array.isArray(params.taskId) ? params.taskId[0] : params.taskId;
  const requestedCallId = Array.isArray(params.callId) ? params.callId[0] : params.callId;
  const autoAnswer = (Array.isArray(params.answer) ? params.answer[0] : params.answer) === '1';
  const [userId, setUserId] = useState<string | null>(null);
  const [call, setCall] = useState<CallSession | null>(null);
  const [phase, setPhase] = useState<'loading' | 'ready' | 'preparing' | 'ringing' | 'connecting' | 'connected' | 'ended'>('loading');
  const [error, setError] = useState('');
  const [muted, setMuted] = useState(false);
  const [remoteReady, setRemoteReady] = useState(false);
  const [audioUnlocked, setAudioUnlocked] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [taskLabel, setTaskLabel] = useState('Your task conversation');
  const [person, setPerson] = useState<{ name: string; path: string | null }>({ name: 'Task partner', path: null });
  const [refreshKey, setRefreshKey] = useState(0);
  const incoming = !!call && !!userId && call.caller_id !== userId;
  const tonePhase = phase === 'ringing' ? (incoming ? 'incoming' : 'outgoing') :
    phase === 'connected' ? 'active' : phase === 'connecting' || phase === 'ended' ? phase : 'idle';
  const { unlock, soundBlocked } = useCallTone(tonePhase);
  const localVideo = useRef<HTMLVideoElement>(null);
  const remoteVideo = useRef<HTMLVideoElement>(null);
  const peer = useRef<RTCPeerConnection | null>(null);
  const localStream = useRef<MediaStream | null>(null);
  const remoteStream = useRef<MediaStream | null>(null);
  const currentCall = useRef<CallSession | null>(null);
  const joined = useRef(false);
  const startedHere = useRef(false);
  const busy = useRef(false);
  const alive = useRef(true);
  const seenSignals = useRef(new Set<string>());
  const signalCursor = useRef<string | null>(null);
  const queuedIce = useRef<RTCIceCandidateInit[]>([]);
  const signalQueue = useRef(Promise.resolve());
  const networkDeadline = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const restarts = useRef(0);
  const autoAnswered = useRef(new Set<string>());

  useEffect(() => {
    if (!embedded) return;
    const update = (event: Event) => {
      const detail = (event as CustomEvent).detail;
      if (typeof detail?.access_token === 'string' && typeof detail?.refresh_token === 'string') {
        void requireSupabase().auth.setSession({ access_token: detail.access_token, refresh_token: detail.refresh_token }).then(({ error }) => { if (error && alive.current) setError('Your session could not be refreshed. Reopen the call.'); });
      }
    };
    window.addEventListener('taskro-native-session', update);
    return () => window.removeEventListener('taskro-native-session', update);
  }, [embedded]);

  useEffect(() => {
    if (call && phase !== 'ended') nativeMessage({ type: 'taskro-call-active', callId: call.id });
    if (phase === 'ended') nativeMessage({ type: 'taskro-call-ended' });
  }, [call, phase]);

  const release = useCallback(() => {
    clearTimeout(networkDeadline.current);
    joined.current = false;
    peer.current?.close(); peer.current = null;
    localStream.current?.getTracks().forEach(track => track.stop()); localStream.current = null;
    remoteStream.current?.getTracks().forEach(track => track.stop()); remoteStream.current = null;
    queuedIce.current = [];
    signalCursor.current = null;
    if (localVideo.current) localVideo.current.srcObject = null;
    if (remoteVideo.current) remoteVideo.current.srcObject = null;
  }, []);

  const end = useCallback(async (session = currentCall.current) => {
    release();
    if (alive.current) { setPhase('ended'); setRemoteReady(false); }
    if (session && isOpen(session)) {
      try { await endTaskCall(session.id); }
      catch (cause) { if (alive.current) setError(`Could not end the call for the other person: ${message(cause)}`); }
    }
  }, [release]);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      const active = joined.current || startedHere.current ? currentCall.current : null;
      release();
      if (active && isOpen(active)) void endTaskCall(active.id);
    };
  }, [release]);

  useEffect(() => {
    if ((!taskId || !isUuid(taskId)) && (!requestedCallId || !isUuid(requestedCallId))) {
      void Promise.resolve().then(() => {
        setError('Open calls from a task with a valid task ID.'); setPhase('ready');
      });
      return;
    }
    let live = true;
    async function refresh() {
      try {
        const client = requireSupabase();
        const { data: auth, error: authError } = await client.auth.getUser();
        if (authError) throw authError;
        if (!auth.user) throw new Error('Sign in to make or receive calls.');
        const found = requestedCallId ? await getCall(requestedCallId) :
          currentCall.current ? await getCall(currentCall.current.id) : await getOpenTaskCall(taskId!);
        if (!live) return;
        if (found) {
          if (taskId && found.task_id !== taskId) throw new Error('This call belongs to a different task.');
          otherParticipant(found, auth.user.id);
          if (!isOpen(found)) {
            if (currentCall.current?.id === found.id) release();
            setCall(null); currentCall.current = null; setPhase('ended');
          } else {
            const changed = currentCall.current?.id !== found.id;
            if (changed && joined.current) release();
            currentCall.current = found;
            setCall(previous => previous?.id === found.id && previous.status === found.status ? previous : found);
            if (changed) { seenSignals.current.clear(); signalCursor.current = null; setPhase('ringing'); }
          }
        } else if (currentCall.current) {
          release(); currentCall.current = null; setCall(null); setPhase('ended');
        } else if (!currentCall.current) setPhase('ready');
        setUserId(auth.user.id);
      } catch (cause) {
        if (live) { setError(message(cause)); setPhase('ready'); }
      }
    }
    void refresh();
    const timer = window.setInterval(() => { void refresh(); }, POLL_MS);
    const channel = taskId && isUuid(taskId) ? requireSupabase().channel(`task-call-${taskId}-${Math.random()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'call_sessions', filter: `task_id=eq.${taskId}` }, () => void refresh())
      .subscribe() : null;
    return () => { live = false; clearInterval(timer); if (channel) void requireSupabase().removeChannel(channel); };
  }, [taskId, requestedCallId, refreshKey, release]);

  const effectiveTask = taskId || call?.task_id;
  useEffect(() => {
    if (!effectiveTask || !isUuid(effectiveTask)) return;
    let active = true;
    void taskChatPeople([effectiveTask]).then(rows => { if (active && rows[0]) setPerson({ name: rows[0].full_name, path: rows[0].avatar_path }); }).catch(() => {});
    void requireSupabase().from('tasks').select('title').eq('id', effectiveTask).maybeSingle().then(({ data }) => {
      if (active && typeof data?.title === 'string') setTaskLabel(data.title);
    });
    return () => { active = false; };
  }, [effectiveTask]);

  const handleSignal = useCallback(async (signal: CallSignal) => {
    const connection = peer.current;
    const session = currentCall.current;
    if (!connection || !session || !userId || signal.call_id !== session.id ||
        signal.recipient_id !== userId || signal.sender_id !== otherParticipant(session, userId)) return;
    if (signal.kind === 'offer') {
      if (connection.signalingState !== 'stable') return;
      await connection.setRemoteDescription(signalDescription(signal.payload, 'offer'));
      for (const ice of queuedIce.current.splice(0)) await connection.addIceCandidate(ice);
      const answer = await connection.createAnswer();
      await connection.setLocalDescription(answer);
      await sendSignal(session, userId, 'answer', { type: 'answer', sdp: answer.sdp });
      if (alive.current) setPhase('connecting');
    } else if (signal.kind === 'answer') {
      if (connection.signalingState !== 'have-local-offer') return;
      await connection.setRemoteDescription(signalDescription(signal.payload, 'answer'));
      for (const ice of queuedIce.current.splice(0)) await connection.addIceCandidate(ice);
      if (connection.connectionState === 'connected') { clearTimeout(networkDeadline.current); setPhase('connected'); }
    } else if (signal.kind === 'candidate') {
      const candidate = signalCandidate(signal.payload);
      if (connection.remoteDescription) await connection.addIceCandidate(candidate);
      else queuedIce.current.push(candidate);
    }
  }, [userId]);

  useEffect(() => {
    if (!call || !userId) return;
    let live = true;
    const receive = (signal: CallSignal) => {
      if (!live || !joined.current || seenSignals.current.has(String(signal.id))) return;
      seenSignals.current.add(String(signal.id));
      signalQueue.current = signalQueue.current.then(() => handleSignal(signal)).catch(cause => {
        if (alive.current) setError(message(cause));
      });
    };
    const pull = async () => {
      if (!joined.current) return;
      try {
        let batch: CallSignal[];
        do {
          batch = await getSignals(call.id, userId, signalCursor.current ?? undefined);
          for (const signal of batch) receive(signal);
          if (batch.length) signalCursor.current = String(batch[batch.length - 1]!.id);
        } while (live && joined.current && batch.length === 200);
      }
      catch (cause) { if (live && alive.current) setError(`Signaling unavailable: ${message(cause)}`); }
    };
    const channel = requireSupabase().channel(`call-signals-${call.id}-${Math.random()}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'call_signals', filter: `call_id=eq.${call.id}` }, payload => {
        receive(payload.new as CallSignal);
      }).subscribe();
    void pull();
    const timer = window.setInterval(() => { void pull(); }, POLL_MS);
    return () => { live = false; clearInterval(timer); void requireSupabase().removeChannel(channel); };
  }, [call, userId, handleSignal]);

  const prepare = useCallback(async (session: CallSession, caller: boolean) => {
    if (!userId || busy.current || joined.current) return;
    busy.current = true; setError(''); setPhase('preparing');
    let answered = false;
    try {
      if (!supported()) throw new Error('Calling needs a secure browser with WebRTC and microphone access. Open this page over HTTPS or localhost.');
      otherParticipant(session, userId);
      const stream = await captureCallMedia(session.kind === 'video');
      if (!alive.current || !isOpen(currentCall.current ?? session)) { stream.getTracks().forEach(track => track.stop()); return; }
      localStream.current = stream;
      setMuted(false); setCameraOff(false); setAudioUnlocked(false); setRemoteReady(false);
      if (localVideo.current) { localVideo.current.srcObject = stream; void localVideo.current.play().catch(() => {}); }
      const connection = new RTCPeerConnection(directRtcConfiguration());
      restarts.current = 0;
      peer.current = connection;
      const remote = new MediaStream(); remoteStream.current = remote;
      connection.ontrack = event => {
        if (event.streams[0]) {
          remoteStream.current = event.streams[0];
        } else remote.addTrack(event.track);
        if (remoteVideo.current) {
          remoteVideo.current.srcObject = remoteStream.current;
          void remoteVideo.current.play().then(() => { if (alive.current) setAudioUnlocked(true); }).catch(() => { if (alive.current) setAudioUnlocked(false); });
        }
        if (alive.current) setRemoteReady(true);
      };
      connection.onicecandidate = event => {
        if (event.candidate) void sendSignal(session, userId, 'candidate', event.candidate.toJSON()).catch(cause => {
          if (alive.current) setError(`Could not send network candidate: ${message(cause)}`);
        });
      };
      connection.onconnectionstatechange = () => {
        if (!alive.current) return;
        if (connection.connectionState === 'connected') { clearTimeout(networkDeadline.current); setPhase('connected'); }
        else if (connection.connectionState === 'failed') {
          if (caller && restarts.current++ === 0) void (async () => {
            try { setPhase('connecting'); await connection.setLocalDescription(await connection.createOffer({ iceRestart: true })); await sendSignal(session, userId, 'offer', connection.localDescription!.toJSON()); }
            catch { setError(DIRECT_NETWORK_ERROR); await end(session); }
          })();
          else { setError(DIRECT_NETWORK_ERROR); void end(session); }
        }
        else if (connection.connectionState === 'disconnected') setPhase('connecting');
      };
      stream.getTracks().forEach(track => connection.addTrack(track, stream));
      networkDeadline.current = setTimeout(() => { if (peer.current === connection && connection.connectionState !== 'connected') { setError(DIRECT_NETWORK_ERROR); void end(session); } }, 45000);
      joined.current = caller;
      if (caller) {
        const offer = await connection.createOffer();
        await connection.setLocalDescription(offer);
        await sendSignal(session, userId, 'offer', { type: 'offer', sdp: offer.sdp });
      } else {
        await answerTaskCall(session.id);
        answered = true;
        joined.current = true;
        for (const signal of await getSignals(session.id, userId)) {
          if (!seenSignals.current.has(String(signal.id))) {
            seenSignals.current.add(String(signal.id));
            signalQueue.current = signalQueue.current.then(() => handleSignal(signal));
          }
        }
        await signalQueue.current;
      }
      if (alive.current && connection.connectionState !== 'connected') setPhase('connecting');
    } catch (cause) {
      release(); setError(message(cause)); setPhase('ringing');
      if (caller || answered) await end(session);
    } finally { busy.current = false; }
  }, [userId, end, handleSignal, release]);

  useEffect(() => {
    if (!autoAnswer || !userId || !incoming || !call || phase !== 'ringing' ||
        busy.current || joined.current || autoAnswered.current.has(call.id)) return;
    autoAnswered.current.add(call.id);
    void prepare(call, false);
  }, [autoAnswer, userId, incoming, call, phase, prepare]);

  async function start(kind: CallKind) {
    if (!taskId || !isUuid(taskId) || !userId || busy.current || call) return;
    busy.current = true; setError(''); setPhase('preparing');
    try {
      if (!supported()) throw new Error('Calling needs a secure browser with WebRTC and microphone access. Open this page over HTTPS or localhost.');
      const created = await startTaskCall(taskId, kind);
      otherParticipant(created, userId);
      if (!alive.current) { if (created.caller_id === userId) await endTaskCall(created.id); return; }
      startedHere.current = created.caller_id === userId;
      currentCall.current = created; setCall(created); seenSignals.current.clear(); signalCursor.current = null;
      busy.current = false;
      if (created.caller_id === userId) await prepare(created, true);
      else setPhase('ringing');
    } catch (cause) {
      busy.current = false; setError(message(cause)); setPhase('ready');
    }
  }

  async function leave() { if (busy.current) return; await end(); }
  function toggleMute() {
    const track = localStream.current?.getAudioTracks()[0];
    if (track) { track.enabled = !track.enabled; setMuted(!track.enabled); }
  }
  function toggleCamera() {
    const track = localStream.current?.getVideoTracks()[0];
    if (track) { track.enabled = !track.enabled; setCameraOff(!track.enabled); }
  }
  async function playRemote() {
    if (!remoteVideo.current) return;
    try { await remoteVideo.current.play(); setAudioUnlocked(true); setError(''); }
    catch { setError('Your browser blocked playback. Tap Play call audio again.'); }
  }

  const showCall = phase === 'connected' || phase === 'connecting';
  return <div style={s.page}>
    <div style={s.header}><button type="button" style={s.back} onClick={() => { if (embedded) nativeMessage({ type: 'taskro-close-call' }); else router.back(); }}><Ionicons name="arrow-back" size={20} color="#FFF" /> Back</button><h1 style={s.heading}>Task call</h1></div>
    <p style={s.description}>{taskLabel}</p>
    {error && <p role="alert" style={s.error}>{error}</p>}
    {soundBlocked && <button type="button" style={s.secondary} onClick={() => void unlock()}>Enable sound</button>}
    {!supported() && <p style={s.notice}>Calls require HTTPS or localhost, browser microphone access, and WebRTC.</p>}
    {call && isOpen(call) && <div style={s.card}>
      <CallPulse name={person.name} path={person.path}/><p style={s.eyebrow}>{incoming ? 'Incoming' : 'Outgoing'} {call.kind} call</p>
      <p style={s.status}>{phase === 'connected' ? 'Connected' : phase === 'preparing' ? 'Requesting microphone and camera…' : phase === 'connecting' ? 'Connecting…' : 'Waiting to connect'}</p>
      {incoming && phase === 'ringing' && <button type="button" style={s.primary} onClick={() => void prepare(call, false)}>Answer {call.kind} call</button>}
      {!incoming && phase === 'ringing' && <button type="button" style={s.primary} onClick={() => void prepare(call, true)}>Resume call</button>}
      <button type="button" style={s.danger} onClick={() => void leave()}>{incoming && phase === 'ringing' ? 'Decline' : 'Hang up'}</button>
    </div>}
    {!call && phase !== 'loading' && <div style={s.card}>
      <p style={s.status}>{phase === 'ended' ? 'Call ended' : 'Start a call for this task'}</p>
      {(!embedded || preferredKind === 'voice') && <button type="button" style={preferredKind === 'voice' ? s.primary : s.secondary} disabled={!userId || !taskId || !isUuid(taskId) || phase === 'preparing' || !supported()} onClick={() => void start('voice')}>Voice call</button>}
      {(!embedded || preferredKind === 'video') && <button type="button" style={preferredKind === 'video' ? s.primary : s.secondary} disabled={!userId || !taskId || !isUuid(taskId) || phase === 'preparing' || !supported()} onClick={() => void start('video')}>Video call</button>}
      {phase === 'ended' && <button type="button" style={s.secondary} onClick={() => setRefreshKey(value => value + 1)}>Check for another call</button>}
    </div>}
    <div style={{ ...s.media, display: showCall ? 'grid' : 'none' }}>
      <div style={s.videoWrap}><video ref={remoteVideo} style={{ ...s.video, ...(call?.kind === 'voice' ? { height: 1, opacity: 0 } : {}) }} playsInline autoPlay controls={false} onPlay={() => setAudioUnlocked(true)} />{call?.kind === 'voice' ? <p style={{ color: '#FFF', textAlign: 'center', fontSize: 20 }}>Voice call</p> : null}<span style={s.videoLabel}>Other participant{remoteReady ? '' : ' · connecting'}</span></div>
      <div style={{ ...s.videoWrap, ...(call?.kind === 'voice' ? { display: 'none' } : {}) }}><video ref={localVideo} style={s.video} playsInline muted autoPlay /><span style={s.videoLabel}>{cameraOff ? 'Camera off' : 'You'}</span></div>
    </div>
    {showCall && <div style={s.controls}>
      {!audioUnlocked && <button type="button" style={s.secondary} onClick={() => void playRemote()}>Play call audio</button>}
      <button type="button" style={s.secondary} aria-pressed={muted} onClick={toggleMute}><Ionicons name={muted ? "mic-off-outline" : "mic-outline"} size={20} color="#101408" /> {muted ? 'Unmute mic' : 'Mute mic'}</button>
      {call?.kind === 'video' && <button type="button" style={s.secondary} aria-pressed={cameraOff} onClick={toggleCamera}><Ionicons name={cameraOff ? "videocam-off-outline" : "videocam-outline"} size={20} color="#101408" /> {cameraOff ? 'Turn camera on' : 'Turn camera off'}</button>}
    </div>}
    <p style={s.footnote}>Your microphone and camera are used only when you start or answer a call. Hang up to stop sharing.</p>
  </div>;
}

const s: Record<string, React.CSSProperties> = {
  page: { height: '100%', overflowY: 'auto', boxSizing: 'border-box', padding: 20, background: '#306D38', color: '#FFFFFF', fontFamily: 'Manrope, sans-serif' },
  header: { display: 'flex', alignItems: 'center', gap: 16 },
  heading: { fontSize: 36, letterSpacing: -1.2, margin: 0 }, back: { border: 0, background: 'none', color: '#FFFFFF', fontWeight: 700, minHeight: 44, cursor: 'pointer' },
  description: { color: '#E1EEDC', fontSize: 12, overflowWrap: 'anywhere' },
  card: { background: 'white', color: '#101408', border: '1px solid #DDE6DF', borderRadius: 28, padding: 24, marginTop: 20, display: 'grid', gap: 12 },
  eyebrow: { color: '#306D38', fontSize: 12, fontWeight: 700, textTransform: 'uppercase', margin: 0 },
  status: { fontSize: 26, fontWeight: 700, margin: 0 },
  primary: { border: 0, borderRadius: 24, minHeight: 48, fontFamily: 'inherit', background: '#CBFF00', color: '#101408', padding: '12px 16px', fontWeight: 700, cursor: 'pointer' },
  secondary: { border: '1px solid #9AB5A5', borderRadius: 24, minHeight: 48, fontFamily: 'inherit', background: 'white', color: '#306D38', padding: '12px 16px', fontWeight: 700, cursor: 'pointer' },
  danger: { border: 0, borderRadius: 24, minHeight: 48, fontFamily: 'inherit', background: '#B83B3B', color: 'white', padding: '12px 16px', fontWeight: 700, cursor: 'pointer' },
  error: { color: '#9F2525', background: '#FCEBEB', padding: 12, borderRadius: 10 },
  notice: { color: '#775515', background: '#FFF4D8', padding: 12, borderRadius: 10 },
  media: { gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 20 },
  videoWrap: { position: 'relative', background: '#10231B', borderRadius: 12, overflow: 'hidden', minHeight: 140 },
  video: { width: '100%', height: '100%', objectFit: 'cover' },
  videoLabel: { position: 'absolute', bottom: 8, left: 8, color: 'white', fontSize: 12, background: '#10231BCC', padding: 4 },
  controls: { display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 14 },
  footnote: { color: '#E1EEDC', fontSize: 12, lineHeight: 1.5, marginTop: 28 },
};

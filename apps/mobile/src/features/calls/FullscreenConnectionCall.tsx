import { useEffect, useRef, useState } from 'react';
import { Modal, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { PeerCall } from '../connections/peer';
import { CallPulse } from './CallPulse';
import { setCallPresentation } from './callPresentation';

type Props = { phase: PeerCall; kind: 'voice' | 'video'; name: string; avatar: string | null; local: MediaStream | null; remote: MediaStream | null; muted: boolean; camera: boolean; soundBlocked: boolean; unlockSound: () => Promise<void>; onAnswer: () => void; onEnd: () => void; onMute: () => void; onCamera: () => void };
export function FullscreenConnectionCall(props: Props) {
  const own = useRef<HTMLVideoElement>(null), other = useRef<HTMLVideoElement>(null), audio = useRef<HTMLAudioElement>(null);
  const [blocked, setBlocked] = useState(false);
  const visible = props.phase !== 'idle';
  useEffect(() => { setCallPresentation(visible); return () => setCallPresentation(false); }, [visible]);
  useEffect(() => {
    if (!visible) return;
    const bind = () => {
      if (own.current) { own.current.srcObject = props.local; void own.current.play().catch(() => {}); }
      const output = props.kind === 'video' ? other.current : audio.current;
      if (output) { output.srcObject = props.remote; if (props.remote) void output.play().then(() => setBlocked(false)).catch(() => setBlocked(true)); }
    };
    bind(); const timer = setTimeout(bind, 100); return () => clearTimeout(timer);
  }, [props.local, props.remote, props.kind, visible]);
  const unlock = async () => { await props.unlockSound(); const output = props.kind === 'video' ? other.current : audio.current; if (output && props.remote) { await output.play(); setBlocked(false); } };
  const state = props.phase === 'incoming' ? 'Incoming call' : props.phase === 'outgoing' ? 'Ringing…' : props.phase === 'connecting' ? 'Connecting…' : 'Connected';
  return <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={props.onEnd}><View style={{ flex: 1, backgroundColor: '#306D38' }}><section role="dialog" aria-modal="true" aria-label="Taskro call screen" style={s.screen}>
    <header style={s.header}><span style={s.brand}>taskro<span style={{ color: '#CBFF00' }}>.</span></span><span style={s.tag}>{props.kind === 'video' ? 'Video call' : 'Voice call'}</span></header>
    <main style={s.stage}>
      {props.kind === 'video' && props.remote ? <video ref={other} autoPlay playsInline aria-label="Your connection's video" style={s.remote}/> : null}
      <div style={{ ...s.identity, ...(props.kind === 'video' && props.remote ? { position: 'absolute', top: 18, left: 20, alignItems: 'flex-start', background: '#0b1c17a8', borderRadius: 18, padding: 14 } : {}) }}>
        {(!props.remote || props.kind === 'voice') && <CallPulse name={props.name} path={props.avatar} size={104}/>}
        <h1 style={s.name}>{props.name}</h1><p aria-live="polite" style={s.status}>{state}</p>
      </div>
      {props.kind === 'video' && props.local && <video ref={own} autoPlay playsInline muted aria-label="Your camera preview" style={s.preview}/>}
      {props.kind === 'voice' && <audio ref={audio} autoPlay aria-label="Call audio"/>}
    </main>
    {(blocked || props.soundBlocked) && <button style={s.sound} onClick={() => void unlock().catch(() => setBlocked(true))}>Enable call sound</button>}
    <footer style={s.footer}>{props.phase === 'incoming' ? <><button aria-label="Decline call" style={{ ...s.button, background: '#dc4355' }} onClick={props.onEnd}><Ionicons name="close" size={28} color="#fff"/><span style={s.label}>Decline</span></button><button aria-label="Answer call" style={{ ...s.button, background: '#CBFF00' }} onClick={() => { void props.unlockSound(); props.onAnswer(); }}><Ionicons name="call" size={27} color="#101408"/><span style={{ ...s.label, color: '#fff' }}>Answer</span></button></> : <><button aria-pressed={props.muted} aria-label={props.muted ? 'Unmute' : 'Mute'} style={{ ...s.button, background: props.muted ? '#CBFF00' : '#ffffff20' }} onClick={props.onMute}><Ionicons name={props.muted ? "mic-off" : "mic"} size={26} color={props.muted ? "#101408" : "#fff"}/><span style={s.label}>{props.muted ? 'Unmute' : 'Mute'}</span></button>{props.kind === 'video' && <button aria-pressed={!props.camera} aria-label={props.camera ? 'Camera off' : 'Camera on'} style={{ ...s.button, background: props.camera ? '#ffffff20' : '#CBFF00' }} onClick={props.onCamera}><Ionicons name={props.camera ? "videocam" : "videocam-off"} size={26} color={props.camera ? "#fff" : "#101408"}/><span style={s.label}>{props.camera ? 'Camera on' : 'Camera off'}</span></button>}<button aria-label="End call" style={{ ...s.button, background: '#dc4355' }} onClick={props.onEnd}><Ionicons name="call" size={27} color="#fff" style={{ transform: [{ rotate: "135deg" }] }}/><span style={s.label}>End call</span></button></>}</footer>
    <p style={s.note}>Your call stays in Taskro</p>
  </section></View></Modal>;
}
const s: Record<string, React.CSSProperties> = {
  screen: { height: '100%', minHeight: 0, width: '100%', maxWidth: 520, margin: '0 auto', display: 'flex', flexDirection: 'column', color: '#fff', fontFamily: 'Manrope, sans-serif', background: '#306D38', boxSizing: 'border-box', overflow: 'hidden' },
  header: { padding: '24px 24px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }, brand: { fontSize: 24, fontWeight: 800 }, tag: { fontSize: 12, color: '#c1d8ca' },
  stage: { flex: 1, minHeight: 100, position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }, identity: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, zIndex: 2, textAlign: 'center' }, name: { margin: 0, fontSize: 36, fontWeight: 800, overflowWrap: 'anywhere', letterSpacing: -.7 }, status: { margin: 0, fontSize: 14, color: '#EBF4E6' }, remote: { width: '100%', height: '100%', objectFit: 'cover' }, preview: { position: 'absolute', bottom: 16, right: 16, width: 104, height: 142, objectFit: 'cover', borderRadius: 20, border: '2px solid #ffffff50', background: '#163b29', zIndex: 3 },
  footer: { display: 'flex', justifyContent: 'center', gap: 28, padding: '24px 20px 32px' }, button: { border: '1px solid #ffffff50', borderRadius: '50%', width: 62, height: 62, color: '#fff', fontSize: 27, position: 'relative', cursor: 'pointer', flexShrink: 0 }, label: { position: 'absolute', top: 72, left: -12, width: 86, fontSize: 12, fontWeight: 500 }, note: { margin: '16px 0 22px', textAlign: 'center', color: '#DAE9D4', fontSize: 11 }, sound: { alignSelf: 'center', padding: '12px 18px', borderRadius: 20, border: '1px solid #719f83', color: '#e7f5ec', background: '#1b3d2d', cursor: 'pointer' },
};

import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { colors } from '../customer/theme';
import { attachmentFormat, messageId, type ChatAttachment } from './attachments';
export type VoiceRecorderProps = { disabled: boolean; onReady: (file: ChatAttachment) => void; onError: (error: string) => void; onRecordingChange: (recording: boolean) => void };

export function VoiceRecorder({ disabled, onReady, onError, onRecordingChange }: VoiceRecorderProps) {
  const [recording, setRecording] = useState(false);
  const recorder = useRef<MediaRecorder | null>(null), stream = useRef<MediaStream | null>(null), timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined), pending = useRef(false), active = useRef(false);
  const callbacks = useRef({ onReady, onError, onRecordingChange });
  useEffect(() => { callbacks.current = { onReady, onError, onRecordingChange }; }, [onReady, onError, onRecordingChange]);
  useFocusEffect(useCallback(() => { active.current = true; setRecording(false); callbacks.current.onRecordingChange(false); return () => { active.current = false; clearTimeout(timer.current); if (recorder.current?.state === 'recording') { recorder.current.onstop = null; recorder.current.stop(); } stream.current?.getTracks().forEach(track => track.stop()); }; }, []));
  const record = async () => {
    if (recorder.current?.state === 'recording') { recorder.current.stop(); return; }
    if (pending.current || disabled) return;
    pending.current = true;
    try {
      if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices?.getUserMedia) throw new Error('Recording is unavailable in this browser. Use Audio to upload a voice file.');
      stream.current = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!active.current) { stream.current.getTracks().forEach(track => track.stop()); return; }
      const mimeType = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'].find(type => MediaRecorder.isTypeSupported(type));
      const instance = new MediaRecorder(stream.current, mimeType ? { mimeType } : undefined), parts: Blob[] = [];
      recorder.current = instance;
      instance.ondataavailable = event => { if (event.data.size) parts.push(event.data); };
      instance.onerror = () => { clearTimeout(timer.current); stream.current?.getTracks().forEach(track => track.stop()); setRecording(false); callbacks.current.onRecordingChange(false); callbacks.current.onError('Recording failed. Try again or upload an audio file.'); };
      instance.onstop = () => {
        clearTimeout(timer.current); stream.current?.getTracks().forEach(track => track.stop());
        if (!active.current) return;
        setRecording(false); callbacks.current.onRecordingChange(false);
        try {
          const blob = new Blob(parts, { type: instance.mimeType.split(';')[0] || 'audio/webm' });
          const format = attachmentFormat(blob.type, blob.size), id = messageId(), file = new globalThis.File([blob], `Voice note.${format.extension}`, { type: format.mime });
          callbacks.current.onReady({ id, ...format, asset: { uri: URL.createObjectURL(file), name: file.name, size: file.size, mimeType: file.type, file, lastModified: file.lastModified } });
        } catch (cause) { callbacks.current.onError(cause instanceof Error ? cause.message : 'Could not prepare your voice note.'); }
      };
      instance.start(); setRecording(true); callbacks.current.onRecordingChange(true); timer.current = setTimeout(() => { if (instance.state === 'recording') instance.stop(); }, 60000);
    } catch (cause) { stream.current?.getTracks().forEach(track => track.stop()); callbacks.current.onError(cause instanceof Error ? cause.message : 'Microphone unavailable.'); }
    finally { pending.current = false; }
  };
  return <Pressable accessibilityRole="button" accessibilityLabel={recording ? 'Stop recording' : 'Record audio'} disabled={disabled && !recording} onPress={() => void record()} style={{ width: 40, height: 44, alignItems: 'center', justifyContent: 'center' }}><Ionicons name={recording ? 'stop-circle' : 'mic-outline'} size={24} color={recording ? colors.danger : colors.green}/></Pressable>;
}

import { useCallback, useRef, useState } from 'react';
import { Pressable } from 'react-native';
import { File } from 'expo-file-system';
import { AudioModule, RecordingPresets, setAudioModeAsync, useAudioRecorder } from 'expo-audio';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../customer/theme';
import { attachmentFormat, messageId } from './attachments';
import type { VoiceRecorderProps } from './VoiceRecorder';
export function VoiceRecorder({ disabled, onReady, onError, onRecordingChange }: VoiceRecorderProps) {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY), [recording, setRecording] = useState(false), pending = useRef(false), active = useRef(false), timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useFocusEffect(useCallback(() => { active.current = true; setRecording(false); onRecordingChange(false); return () => { active.current = false; clearTimeout(timer.current); if (recorder.isRecording) void recorder.stop().catch(() => {}); void setAudioModeAsync({ allowsRecording: false }).catch(() => {}); }; }, [recorder, onRecordingChange]));
  async function record() {
    if (pending.current) return; pending.current = true;
    try {
      if (recording) {
        clearTimeout(timer.current); await recorder.stop(); setRecording(false); onRecordingChange(false); await setAudioModeAsync({ allowsRecording: false });
        if (!active.current || !recorder.uri) return;
        const file = new File(recorder.uri), format = attachmentFormat('audio/mp4', file.size);
        onReady({ id: messageId(), ...format, asset: { uri: recorder.uri, name: 'Voice note.m4a', size: file.size, mimeType: 'audio/mp4', lastModified: Date.now() } });
      } else {
        const permission = await AudioModule.requestRecordingPermissionsAsync(); if (!permission.granted) throw new Error('Allow microphone access to record a voice note.');
        if (!active.current) return;
        await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true }); await recorder.prepareToRecordAsync();
        if (!active.current) return;
        recorder.record(); setRecording(true); onRecordingChange(true);
        timer.current = setTimeout(() => { void recorder.stop().then(() => { if (active.current) { setRecording(false); onRecordingChange(false); const uri = recorder.uri; if (uri) { const file = new File(uri); onReady({ id: messageId(), ...attachmentFormat('audio/mp4', file.size), asset: { uri, name: 'Voice note.m4a', size: file.size, mimeType: 'audio/mp4', lastModified: Date.now() } }); } } }).catch(() => onError('Could not finish recording.')).finally(() => void setAudioModeAsync({ allowsRecording: false })); }, 60000);
      }
    } catch (cause) { onError(cause instanceof Error ? cause.message : 'Recording unavailable.'); }
    finally { pending.current = false; }
  }
  return <Pressable accessibilityRole="button" accessibilityLabel={recording ? 'Stop recording' : 'Record audio'} disabled={disabled && !recording} onPress={() => void record()} style={{ width: 40, height: 44, alignItems: 'center', justifyContent: 'center' }}><Ionicons name={recording ? 'stop-circle' : 'mic-outline'} size={24} color={recording ? colors.danger : colors.green}/></Pressable>;
}

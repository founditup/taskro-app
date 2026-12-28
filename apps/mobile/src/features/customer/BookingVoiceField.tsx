import { useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { VoiceRecorder } from '../chat/VoiceRecorder';
import type { ChatAttachment } from '../chat/attachments';
import { MediaPlayer } from '../hero/quoteMedia';
import { Body, Button } from './ui';
import { colors, font, radius } from './theme';
import { Ionicons } from '@expo/vector-icons';
import type { TaskMediaAttachment } from './taskMedia';

export function BookingVoiceField({ purpose, media, disabled, onReady, onRemove, onError, onRecordingChange }: {
    purpose: 'title' | 'description'; media: TaskMediaAttachment | undefined; disabled: boolean;
    onReady: (file: ChatAttachment) => void; onRemove: () => void; onError: (error: string) => void;
    onRecordingChange: (recording: boolean) => void;
}) {
    // The native recorder's focus lifecycle depends on a stable callback.
    const recordingChange = useCallback((recording: boolean) => onRecordingChange(recording), [onRecordingChange]);
    return <View style={styles.card}>
        <View style={styles.row}>
            <View style={styles.copy}><Text style={styles.label}>{purpose === 'title' ? 'Task title' : 'Task details'}</Text><View style={styles.status}><Ionicons name={media ? "checkmark-circle-outline" : "mic-outline"} size={16} color={colors.green}/><Text style={styles.statusText}>{media ? 'Recording saved' : 'Record your voice'}</Text></View></View>
            <VoiceRecorder disabled={disabled} onReady={onReady} onError={onError} onRecordingChange={recordingChange} />
        </View>
        <Body muted>Tap to record. Tap again to save.</Body>
        {media && <><MediaPlayer media={{ id: media.id, kind: 'audio', url: media.uri }} label={`Task ${purpose} recording`} /><Button label={`Remove ${purpose} recording`} variant="ghost" disabled={disabled} onPress={onRemove} /></>}
    </View>;
}

const styles = StyleSheet.create({
    card: { gap: 8, padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
    row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    copy: { flex: 1 },
    label: { fontFamily: font, fontSize: 15, fontWeight: '800', color: colors.ink },
    status: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
    statusText: { fontFamily: font, fontSize: 12, color: colors.green, fontWeight: '600' },
});

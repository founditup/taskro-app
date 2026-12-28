import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../customer/theme';
import { Avatar } from '../profile/Avatar';

export type ChatParticipant = {
  name: string;
  avatar_path?: string | null | undefined;
  role: 'customer' | 'hero';
  bio?: string | null | undefined;
  verified?: boolean | undefined;
  rating?: number | null | undefined;
  ratingCount?: number | undefined;
  completedTasks?: number | undefined;
};

export function ChatProfile({ participant, taskTitle, taskNumber, canCall = false, onVoice, onVideo }: {
  participant: ChatParticipant;
  taskTitle: string;
  taskNumber?: string;
  canCall?: boolean;
  onVoice?: () => void;
  onVideo?: () => void;
}) {
  return <View style={styles.card}>
    <View style={styles.head}>
      <Avatar name={participant.name} path={participant.avatar_path} size={48}/>
      <View style={styles.identity}>
        <Text style={styles.name}>{participant.name}</Text>
        <Text style={styles.role}>{participant.role === 'hero' ? 'TaskHero' : 'Customer'}{participant.verified ? ' · Verified' : ''}</Text>
      </View>
    </View>
    {participant.bio ? <Text style={styles.bio}>{participant.bio}</Text> : null}
    {participant.role === 'hero' ? <Text style={styles.meta}>{participant.ratingCount ? `★ ${Number(participant.rating ?? 0).toFixed(1)} · ${participant.ratingCount} ratings` : 'New TaskHero'}{typeof participant.completedTasks === 'number' ? ` · ${participant.completedTasks} tasks completed` : ''}</Text> : null}
    <View style={styles.task}><Text style={styles.taskLabel}>THIS CONVERSATION</Text><Text style={styles.taskTitle}>{taskTitle}{taskNumber ? ` · ${taskNumber}` : ''}</Text></View>
    {canCall && (onVoice || onVideo) ? <View style={styles.actions}>
      {onVoice ? <Pressable accessibilityRole="button" onPress={onVoice} style={styles.action}><Text style={styles.actionText}>Voice call</Text></Pressable> : null}
      {onVideo ? <Pressable accessibilityRole="button" onPress={onVideo} style={styles.action}><Text style={styles.actionText}>Video call</Text></Pressable> : null}
    </View> : null}
  </View>;
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: 18, padding: 16, gap: 12, borderWidth: 1, borderColor: colors.line },
  head: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center' },
  initials: { color: colors.white, fontWeight: '800', fontSize: 17 },
  identity: { flex: 1 }, name: { color: colors.ink, fontSize: 17, fontWeight: '700' },
  role: { color: colors.muted, fontSize: 12, marginTop: 2 }, bio: { color: colors.ink, fontSize: 13, lineHeight: 19 },
  meta: { color: colors.green, fontSize: 12, fontWeight: '600' },
  task: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 11 },
  taskLabel: { color: colors.muted, fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  taskTitle: { color: colors.ink, fontSize: 13, marginTop: 3 },
  actions: { flexDirection: 'row', gap: 8 },
  action: { flex: 1, borderRadius: 12, borderWidth: 1, borderColor: colors.green, padding: 10, alignItems: 'center' },
  actionText: { color: colors.green, fontWeight: '700', fontSize: 12 },
});

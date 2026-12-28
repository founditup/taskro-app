import { useCallback } from 'react';
import { Text, View } from 'react-native';
import { MediaPlayer, taskMedia } from '../hero/quoteMedia';
import { Body, Button, Card } from './ui';
import { colors } from './theme';
import { useLive } from './live';
import { requireSupabase } from '../../lib/supabase';

export function TaskMediaCard({ taskId, title = 'Your task brief' }: { taskId: string; title?: string }) {
  const result = useLive(useCallback(async () => {
    const media = await taskMedia(taskId);
    const paths = await requireSupabase().from('task_media').select('id,storage_path').eq('task_id', taskId);
    if (paths.error) throw new Error(paths.error.message);
    return media.map(item => {
      const path = paths.data?.find(row => row.id === item.id)?.storage_path as string | undefined;
      const purpose = path?.match(/-(title|description)\.[^.]+$/)?.[1];
      return { ...item, label: purpose ? `Task ${purpose} recording` : undefined };
    });
  }, [taskId]), ['task_media']);
  const media = result.data ?? [];
  if (!media.length && !result.error && !result.loading) return null;
  return <Card>
    <Text style={{ color: colors.ink, fontWeight: '700', fontSize: 18 }}>{title}</Text>
    {result.loading ? <Body muted>Loading your audio or video…</Body> : null}
    {result.error ? <><Text accessibilityRole="alert" style={{ color: colors.danger }}>{result.error}</Text><Button label="Try again" variant="secondary" onPress={() => { void result.refresh(); }} /></> : null}
    {media.map((item, index) => <View key={item.id} style={{ gap: 8 }}>
      <Body muted>{item.label ?? `${item.kind === 'video' ? 'Video' : 'Audio'} ${index + 1}`}</Body>
      <MediaPlayer media={item} label={item.label ?? `Task ${item.kind} ${index + 1}`} />
    </View>)}
  </Card>;
}

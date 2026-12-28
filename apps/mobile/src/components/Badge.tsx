import { StyleSheet, View } from 'react-native';

import { Text } from './Text';
import { useTheme } from '@/theme';

type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'info';

export function Badge({ label, tone = 'neutral' }: { label: string; tone?: BadgeTone }) {
  const theme = useTheme();
  const colors: Record<BadgeTone, { background: string; foreground: string }> = {
    neutral: { background: theme.colors.background, foreground: theme.colors.textMuted },
    success: { background: theme.colors.accentSoft, foreground: theme.colors.accent },
    warning: { background: theme.colors.warningSoft, foreground: theme.colors.warning },
    danger: { background: theme.colors.dangerSoft, foreground: theme.colors.danger },
    info: { background: theme.colors.infoSoft, foreground: theme.colors.info },
  };
  const selected = colors[tone];
  return <View style={[styles.badge, { backgroundColor: selected.background }]}><Text style={{ color: selected.foreground }} variant="caption">{label}</Text></View>;
}

const styles = StyleSheet.create({ badge: { alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 } });

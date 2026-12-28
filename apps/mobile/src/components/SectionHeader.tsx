import { StyleSheet, View } from 'react-native';

import { Text } from './Text';

export function SectionHeader({ action, subtitle, title }: { action?: React.ReactNode; subtitle?: string; title: string }) {
  return <View style={styles.row}><View style={styles.copy}><Text variant="heading">{title}</Text>{subtitle ? <Text color="muted" variant="caption">{subtitle}</Text> : null}</View>{action}</View>;
}

const styles = StyleSheet.create({ row: { alignItems: 'center', flexDirection: 'row', gap: 12, justifyContent: 'space-between' }, copy: { flex: 1, gap: 2 } });

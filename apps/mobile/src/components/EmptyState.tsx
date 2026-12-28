import { StyleSheet, View } from 'react-native';

import { Text } from './Text';

export function EmptyState({ action, description, icon, title }: { action?: React.ReactNode; description: string; icon?: React.ReactNode; title: string }) {
  return <View style={styles.container}>{icon}<View style={styles.copy}><Text variant="heading">{title}</Text><Text color="muted" style={styles.center}>{description}</Text></View>{action}</View>;
}

const styles = StyleSheet.create({ container: { alignItems: 'center', gap: 16, paddingHorizontal: 24, paddingVertical: 40 }, copy: { alignItems: 'center', gap: 6 }, center: { textAlign: 'center' } });

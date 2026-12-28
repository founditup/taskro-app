import { Image, StyleSheet, View } from 'react-native';

import { Text } from './Text';
import { useTheme } from '@/theme';

export function Avatar({ name, size = 44, uri }: { name: string; size?: number; uri?: string }) {
  const theme = useTheme();
  const initials = name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
  const shape = { borderRadius: size / 2, height: size, width: size };
  if (uri) return <Image accessibilityLabel={`${name}'s profile photo`} source={{ uri }} style={shape} />;
  return <View accessibilityLabel={`${name}'s initials`} style={[styles.fallback, shape, { backgroundColor: theme.colors.accentSoft }]}><Text color="primary" variant="label">{initials}</Text></View>;
}

const styles = StyleSheet.create({ fallback: { alignItems: 'center', justifyContent: 'center' } });

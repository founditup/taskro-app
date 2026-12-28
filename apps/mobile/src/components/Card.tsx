import { View, type ViewProps } from 'react-native';

import { useTheme } from '@/theme';

export function Card({ style, ...props }: ViewProps) {
  const theme = useTheme();
  return <View {...props} style={[{ backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderRadius: theme.radii.lg, borderWidth: 1, padding: theme.spacing.lg }, theme.shadows.card, style]} />;
}

import { Text as NativeText, type TextProps as NativeTextProps, type TextStyle } from 'react-native';

import { useTheme } from '@/theme';

type TextVariant = 'display' | 'title' | 'heading' | 'body' | 'bodyStrong' | 'label' | 'caption';

export type TextProps = NativeTextProps & {
  color?: 'default' | 'muted' | 'primary' | 'danger' | 'inverse';
  variant?: TextVariant;
};

export function Text({ color = 'default', style, variant = 'body', ...props }: TextProps) {
  const theme = useTheme();
  const colorMap = {
    default: theme.colors.text,
    muted: theme.colors.textMuted,
    primary: theme.colors.primary,
    danger: theme.colors.danger,
    inverse: theme.colors.onPrimary,
  } satisfies Record<NonNullable<TextProps['color']>, string>;

  return <NativeText {...props} style={[theme.typography[variant] as TextStyle, { color: colorMap[color] }, style]} />;
}

import { ActivityIndicator, Pressable, type PressableProps, StyleSheet, View } from 'react-native';

import { Text } from './Text';
import { useTheme } from '@/theme';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

export type ButtonProps = Omit<PressableProps, 'children'> & {
  label: string;
  loading?: boolean;
  leftAccessory?: React.ReactNode;
  variant?: ButtonVariant;
};

export function Button({ disabled, label, leftAccessory, loading = false, style, variant = 'primary', ...props }: ButtonProps) {
  const theme = useTheme();
  const isDisabled = disabled || loading;
  const backgrounds: Record<ButtonVariant, string> = {
    primary: theme.colors.primary,
    secondary: theme.colors.surface,
    ghost: theme.colors.transparent,
    danger: theme.colors.danger,
  };
  const foreground = variant === 'primary' || variant === 'danger' ? 'inverse' : variant === 'ghost' ? 'primary' : 'default';

  return (
    <Pressable
      accessibilityRole="button"
      disabled={isDisabled}
      {...props}
      style={({ pressed }) => [
        styles.base,
        { backgroundColor: backgrounds[variant], borderColor: variant === 'secondary' ? theme.colors.border : theme.colors.transparent },
        pressed && !isDisabled && styles.pressed,
        isDisabled && styles.disabled,
        typeof style === 'function' ? style({ pressed, hovered: false }) : style,
      ]}
    >
      <View style={styles.content}>
        {loading ? <ActivityIndicator color={variant === 'primary' || variant === 'danger' ? theme.colors.onPrimary : theme.colors.primary} /> : leftAccessory}
        <Text color={foreground} variant="bodyStrong">{label}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', borderRadius: 14, borderWidth: 1, justifyContent: 'center', minHeight: 52, paddingHorizontal: 20 },
  content: { alignItems: 'center', flexDirection: 'row', gap: 8 },
  disabled: { opacity: 0.48 },
  pressed: { opacity: 0.82, transform: [{ scale: 0.99 }] },
});

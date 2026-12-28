import { forwardRef } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { Text } from './Text';
import { useTheme } from '@/theme';

export type InputProps = TextInputProps & { error?: string; hint?: string; label: string };

export const Input = forwardRef<TextInput, InputProps>(function Input({ error, hint, label, style, ...props }, ref) {
  const theme = useTheme();
  const helper = error ?? hint;
  return (
    <View style={styles.wrapper}>
      <Text variant="label">{label}</Text>
      <TextInput
        ref={ref}
        accessibilityLabel={props.accessibilityLabel ?? label}
        placeholderTextColor={theme.colors.textMuted}
        {...props}
        style={[styles.input, { backgroundColor: theme.colors.surface, borderColor: error ? theme.colors.danger : theme.colors.border, color: theme.colors.text }, style]}
      />
      {helper ? <Text color={error ? 'danger' : 'muted'} variant="caption">{helper}</Text> : null}
    </View>
  );
});

const styles = StyleSheet.create({ wrapper: { gap: 6 }, input: { borderRadius: 12, borderWidth: 1, fontSize: 16, minHeight: 52, paddingHorizontal: 14, paddingVertical: 12 } });

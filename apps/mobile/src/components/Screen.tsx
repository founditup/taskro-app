import { ScrollView, type ScrollViewProps, StyleSheet, View, type ViewProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from '@/theme';

type ScreenProps = ViewProps & { scroll?: false } | (ScrollViewProps & { scroll: true });

export function Screen(props: ScreenProps) {
  const theme = useTheme();
  const { scroll, style, ...rest } = props;

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.safeArea, { backgroundColor: theme.colors.background }]}>
      {scroll ? (
        <ScrollView contentContainerStyle={[styles.content, style]} keyboardShouldPersistTaps="handled" {...rest as ScrollViewProps} />
      ) : (
        <View style={[styles.content, styles.fill, style]} {...rest as ViewProps} />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({ safeArea: { flex: 1 }, content: { padding: 20 }, fill: { flex: 1 } });

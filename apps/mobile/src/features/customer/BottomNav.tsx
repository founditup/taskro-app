import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useSegments } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from './theme';
import { useCallPresentation } from '../calls/callPresentation';

const items = [
  { key: 'home', label: 'Home', icon: 'home', href: '/(customer)/home' },
  { key: 'tasks', label: 'Tasks', icon: 'receipt', href: '/(customer)/tasks' },
  { key: 'book' },
  { key: 'connections', label: 'Chats', icon: 'chatbubbles', href: '/(customer)/connections' },
  { key: 'profile', label: 'Account', icon: 'person', href: '/(customer)/profile' },
] as const;
export function BottomNav({current:overrideCurrent,onNavigate,onBook}:{current?:string;onNavigate?:(href:string)=>void;onBook?:()=>void} = {}) {
  const segments = useSegments();
  const current = overrideCurrent ?? segments[segments.length - 1];
  const insets = useSafeAreaInsets();
  const callPresented = useCallPresentation();
  if (callPresented && !onNavigate) return null;
  return (
    <View style={[styles.nav, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      {items.map((item) => {
        if (item.key === 'book') {
          return (
            <Pressable key={item.key} accessibilityRole="button" accessibilityLabel="Book a TaskHero"
              onPress={onBook ?? (() => router.push('/(customer)/create'))} style={styles.book}>
              <Text style={styles.bookText}>＋ Book</Text>
            </Pressable>
          );
        }
        const selected = current === item.key || (item.key === 'connections' && ['messages', 'direct-chat', 'connection-requests'].includes(current || '')) || (item.key === 'profile' && current === 'analytics');
        return (
          <Pressable
            key={item.key}
            onPress={() => { if (current !== item.key) if(onNavigate)onNavigate(item.href);else router.replace(item.href); }}
            accessibilityRole="tab"
            aria-selected={selected}
            accessibilityLabel={item.label}
            accessibilityState={{ selected }}
            style={styles.item}
          >
            <View style={[styles.iconWrap, selected && styles.iconWrapActive]}>
              <Ionicons
                name={selected ? item.icon : `${item.icon}-outline`}
                size={25}
                color={selected ? colors.green : colors.muted}
              />
            </View>
            <Text style={[styles.label, selected && styles.active]}>
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
const styles = StyleSheet.create({
  book: { alignSelf: 'center', minHeight: 46, paddingHorizontal: 15, borderRadius: 17, backgroundColor: colors.lime, borderColor: colors.ink, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  bookText: { color: colors.ink, fontSize: 14, fontWeight: '800' },
  nav: {
    flexDirection: "row",
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: 7,
    paddingHorizontal: 8,
  },
  item: { flex: 1, minHeight: 58, alignItems: 'center', justifyContent: 'center', gap: 2 },
  iconWrap: {
    height: 28,
    minWidth: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  iconWrapActive: { backgroundColor: colors.surface },
  label: { color: colors.muted, fontSize: 11, fontWeight: "700" },
  active: { color: colors.green },
});

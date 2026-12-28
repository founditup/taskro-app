import { Ionicons } from '@expo/vector-icons';
import { router, useSegments } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../customer/theme';
import { useCallPresentation } from '../calls/callPresentation';

const items = [
  { key: 'index', label: 'Home', icon: 'home', href: '/hero' },
  { key: 'nearby', label: 'Nearby', icon: 'location', href: '/hero/nearby' },
  { key: 'connections', label: 'Chats', icon: 'chatbubbles', href: '/hero/connections' },
  { key: 'analytics', label: 'Analytics', icon: 'stats-chart', href: '/hero/analytics' },
  { key: 'settings', label: 'Account', icon: 'person', href: '/hero/settings' },
] as const;

export function HeroBottomNav({current:overrideCurrent,onNavigate,onBook}:{current?:string;onNavigate?:(href:string)=>void;onBook?:()=>void} = {}) {
  const segments = useSegments();
  const current = overrideCurrent ?? segments[segments.length - 1];
  const insets = useSafeAreaInsets();
  const callPresented = useCallPresentation();
  if (callPresented && !onNavigate) return null;

  return <View style={[styles.nav, { paddingBottom: Math.max(insets.bottom, 10) }]}>
    {items.map(item => {
      const selected = current === item.key || (item.key === 'connections' && ['chat', 'direct-chat', 'connection-requests'].includes(current || '')) || (item.key === 'index' && current === 'hero') || (item.key === 'settings' && ['profile', 'business', 'kyc', 'availability', 'work-location', 'support', 'legal', 'info'].includes(current || ''));
      return <Pressable
        key={item.key}
        accessibilityRole="tab"
        aria-selected={selected}
        accessibilityLabel={item.label}
        accessibilityState={{ selected }}
        onPress={() => { if (current !== item.key && !(item.key === 'index' && current === 'hero')) if(onNavigate)onNavigate(item.href);else router.replace(item.href); }}
        style={styles.item}
      >
        <View style={[styles.iconWrap, selected && styles.iconWrapActive]}>
          <Ionicons name={selected ? item.icon : `${item.icon}-outline`} size={25} color={selected ? colors.green : colors.muted} />
        </View>
        <Text style={[styles.label, selected && styles.active]}>{item.label}</Text>
      </Pressable>;
    })}
  </View>;
}

const styles = StyleSheet.create({
  nav: { flexDirection: 'row', backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 7, paddingHorizontal: 4 },
  item: { flex: 1, minHeight: 58, alignItems: 'center', justifyContent: 'center', gap: 2 },
  iconWrap: { height: 28, minWidth: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  iconWrapActive: { backgroundColor: colors.surface },
  label: { color: colors.muted, fontSize: 11, fontWeight: '700' },
  active: { color: colors.green },
});

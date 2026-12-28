import { Redirect, Stack, usePathname } from 'expo-router';
import { View } from 'react-native';
import { useAuth } from '../../src/lib/auth';
import { BottomNav } from '../../src/features/customer/BottomNav';
import { HeroBottomNav } from '../../src/features/hero/HeroBottomNav';

export default function HeroLayout() {
  const { profile } = useAuth();
  const pathname = usePathname();
  if (profile?.role !== 'hero' && pathname !== '/hero/info') return <Redirect href="/(customer)/home" />;
  return <View style={{ flex: 1 }}>
    <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }} />
    {profile?.role === 'hero' ? <HeroBottomNav /> : <BottomNav />}
  </View>;
}

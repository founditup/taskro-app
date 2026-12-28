import { Stack } from 'expo-router';
import { View } from 'react-native';
import { HeroBottomNav } from '../../../mobile/src/features/hero/HeroBottomNav';

export default function HeroLayout() {
  return <View style={{ flex: 1 }}>
    <Stack screenOptions={{ headerShown: false }} />
    <HeroBottomNav />
  </View>;
}

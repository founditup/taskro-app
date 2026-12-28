import { Stack } from 'expo-router';
import { View } from 'react-native';
import { BottomNav } from '../../src/features/customer/BottomNav';

export default function CustomerLayout() {
  return <View style={{ flex: 1 }}>
    <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }} />
    <BottomNav />
  </View>;
}

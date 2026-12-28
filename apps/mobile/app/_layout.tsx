import { Slot, Stack, useSegments } from 'expo-router';
import { useFonts } from 'expo-font';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import '../src/styles/theme.css';
import { AuthProvider, profileAccessError, useAuth } from '../src/lib/auth';
import { needsProfileCompletion } from '../src/lib/profileCompletion';
import { IncomingCalls } from '../src/features/calls/IncomingCalls';

export default function RootLayout() {
  const segments = useSegments() as readonly string[];
  if (segments[0] === 'map-host') return <Slot />;
  return <AuthenticatedApp />;
}

function AuthenticatedApp() {
  const [fontsLoaded, fontError] = useFonts({ Manrope: require('../assets/taskro-desktop/manrope-regular.ttf'), 'Manrope-Bold': require('../assets/taskro-desktop/manrope-bold.ttf') });
  if (!fontsLoaded && !fontError) return <ActivityIndicator accessibilityLabel="Loading Taskro" style={{ flex: 1 }} color="#19964F"/>;
  return <AuthProvider><AuthenticatedLayout /></AuthProvider>;
}

function AuthenticatedLayout() {
  const { loading, profile, session } = useAuth();
  const segments = useSegments();
  const isDemo = segments[0] === "demo";
  const allowed = !!session && profile?.role === 'customer' && !profileAccessError(profile);
  const complete = allowed && !needsProfileCompletion(profile!);
  return <View style={styles.viewport}>
    <View style={styles.app}>
      <StatusBar style="dark" />
      {loading && !isDemo ? <ActivityIndicator style={{ flex: 1 }} color="#12B76A" accessibilityLabel="Loading your account" /> :
        <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right', contentStyle: { backgroundColor: '#FFFFFF' } }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="preview" />
          <Stack.Screen name="demo" />
          <Stack.Screen name="get-help" />
          <Stack.Protected guard={complete}>
            <Stack.Screen name="identity" />
            <Stack.Screen name="call" />
            <Stack.Screen name="peer-room" />
          </Stack.Protected>
          <Stack.Protected guard={allowed}>
            <Stack.Screen name="onboarding/complete-profile" />
          </Stack.Protected>
          <Stack.Protected guard={!allowed}>
            <Stack.Screen name="onboarding/index" />
            <Stack.Screen name="onboarding/sign-in" />
            <Stack.Screen name="onboarding/location" />
          </Stack.Protected>
          <Stack.Protected guard={complete && profile?.role === 'customer'}>
            <Stack.Screen name="(customer)" /><Stack.Screen name="account" />
          </Stack.Protected>
        </Stack>}
      {complete && !loading && !isDemo ? <IncomingCalls key={profile.id}/> : null}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  viewport: { flex: 1, width: '100%', alignItems: 'center', backgroundColor: Platform.OS === 'web' ? '#E8EEEB' : '#F6F8F7' },
  app: { flex: 1, width: '100%', maxWidth: Platform.OS === 'web' ? 430 : undefined, backgroundColor: '#F6F8F7', ...(Platform.OS === 'web' ? { boxShadow: '0 0 40px rgba(9,35,58,.12)' } as object : {}) },
});

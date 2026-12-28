import { Slot, Stack, useSegments } from 'expo-router';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';
import '../../mobile/src/styles/theme.css';
import { AuthProvider, profileAccessError, useAuth } from '../../mobile/src/lib/auth';
import { needsProfileCompletion } from '../../mobile/src/lib/profileCompletion';
import { IncomingCalls } from '../../mobile/src/features/calls/IncomingCalls';

export default function RootLayout() {
  const segments = useSegments() as readonly string[];
  if (segments[0] === 'map-host') return <Slot />;
  return <AuthenticatedApp />;
}

function AuthenticatedApp() {
  const [loaded, error] = useFonts({
    Manrope: require('../../mobile/assets/taskro-desktop/manrope-regular.ttf'),
    'Manrope-Bold': require('../../mobile/assets/taskro-desktop/manrope-bold.ttf'),
  });
  if (!loaded && !error) return <Loading />;
  return <AuthProvider><TaskHeroNavigator /></AuthProvider>;
}

function Loading() {
  return <ActivityIndicator accessibilityLabel="Loading TaskHero" color="#306D38" style={styles.loading} />;
}

function TaskHeroNavigator() {
  const { loading, session, profile, recovery } = useAuth();
  const demo = useSegments()[0] === 'demo';
  const worker = recovery.status === 'idle' && !!session && profile?.role === 'hero' && !profileAccessError(profile);
  const ready = worker && !needsProfileCompletion(profile);
  if (loading && !demo) return <Loading />;
  return <View style={styles.viewport}><View style={styles.app}>
    <StatusBar style="dark" />
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#FFFFFF' } }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="taskhero" />
      <Stack.Screen name="demo/taskhero" />
      <Stack.Screen name="onboarding/index" />
      <Stack.Screen name="onboarding/sign-in" />
      <Stack.Protected guard={worker}>
        <Stack.Screen name="onboarding/complete-profile" />
      </Stack.Protected>
      <Stack.Protected guard={ready}>
        <Stack.Screen name="hero" />
        <Stack.Screen name="call" />
        <Stack.Screen name="peer-room" />
      </Stack.Protected>
    </Stack>
    {ready && !loading && !demo && <IncomingCalls key={profile.id} />}
  </View></View>;
}

const styles = StyleSheet.create({
  loading: { flex: 1 },
  viewport: { flex: 1, alignItems: 'center', backgroundColor: '#E8EEEB' },
  app: { flex: 1, width: '100%', maxWidth: Platform.OS === 'web' ? 430 : undefined, backgroundColor: '#FFFFFF' },
});

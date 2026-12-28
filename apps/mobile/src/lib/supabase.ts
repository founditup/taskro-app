import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import 'react-native-url-polyfill/auto';
import { AppState, Platform } from 'react-native';

import { env, isSupabaseConfigured } from './env';

function createSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured || !env.supabaseUrl || !env.supabasePublishableKey) return null;

  return createClient(env.supabaseUrl, env.supabasePublishableKey, {
    auth: {
      storage: AsyncStorage,
      // The native app owns token refresh for its embedded first-party call.
      autoRefreshToken: !(Platform.OS === 'web' && typeof window !== 'undefined' && 'ReactNativeWebView' in window && new URLSearchParams(window.location.search).get('nativeCall') === '1'),
      persistSession: true,
      detectSessionInUrl: false,
    },
  });
}

/** Null when public Supabase environment variables are unavailable. */
export const supabase = createSupabaseClient();

export function watchAuthRefresh() {
  if (!supabase || Platform.OS === 'web') return () => {};
  const client = supabase;
  if (AppState.currentState === 'active') client.auth.startAutoRefresh();
  const subscription = AppState.addEventListener('change', state => {
    if (state === 'active') client.auth.startAutoRefresh();
    else client.auth.stopAutoRefresh();
  });
  return () => { subscription.remove(); client.auth.stopAutoRefresh(); };
}

export function requireSupabase(): SupabaseClient {
  if (!supabase) throw new Error('Supabase is not configured. Add the EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY variables.');
  return supabase;
}

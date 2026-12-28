import { createContext, createElement, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { router } from 'expo-router';
import { appEntry, appRole, appHome } from './appAudience';
import * as Linking from 'expo-linking';
import { Platform } from 'react-native';
import { requireSupabase, supabase, watchAuthRefresh } from './supabase';
import { normalizeEmail } from './email';
import { normalizeIndianPhone } from './phone';
import { needsProfileCompletion } from './profileCompletion';
import { signOutOptionalFirebase } from '../features/firebase/social';
export { normalizeEmail } from './email';

export type AccountRole = 'customer' | 'hero';
export type Profile = { id: string; full_name: string; phone: string | null; role: string; status: string; avatar_path?: string | null; work_bio?: string | null };

async function readAccountProfile(userId: string): Promise<Profile> {
  const { data, error } = await requireSupabase().from('profiles')
    .select('id,full_name,phone,role,status,avatar_path').eq('id', userId).single();
  if (error || !data) throw new Error('We could not load your account profile. Please retry.');
  return data as Profile;
}

export async function fetchProfile(userId: string): Promise<Profile> {
  const profile = await readAccountProfile(userId);
  if (profile.role === 'hero' && !profileAccessError(profile)) {
    const work = await requireSupabase().from('hero_profiles').select('bio').eq('user_id', userId).single();
    if (work.error || !work.data) throw new Error('We could not load your work profile. Please retry.');
    profile.work_bio = work.data.bio;
  }
  return profile;
}

export function accountHome(profile: Profile) {
  if (profileAccessError(profile)) return appEntry;
  if (needsProfileCompletion(profile)) return '/onboarding/complete-profile' as const;
  return appHome;
}

export function profileAccessError(profile: Profile): string | null {
  if (profile.status !== 'active') return `Your account is ${profile.status}. Please contact Taskro support for help.`;
  if (profile.role !== appRole) return appRole === 'hero'
    ? 'Sign in with a TaskHero account to use this app.'
    : 'Sign in with a customer account to use this app.';
  return null;
}

export function authError(error: unknown): string {
  const code = (error as { code?: string } | null)?.code;
  if (code === 'auth/email-already-in-use') return 'An account already exists for this email. Please sign in.';
  if (['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found', 'auth/invalid-email'].includes(code || '')) return 'The email or password is incorrect.';
  if (code === 'auth/too-many-requests') return 'Too many requests. Please wait a few minutes before trying again.';
  if (code === 'auth/network-request-failed') return 'Unable to connect. Check your internet connection and try again.';
  if (code === 'auth/weak-password') return 'Use a password with at least 8 characters.';
  const message = error instanceof Error ? error.message : 'Something went wrong. Please try again.';
  if (/invalid login credentials/i.test(message)) return 'The email or password is incorrect.';
  if (/email not confirmed/i.test(message)) return 'Email confirmation is enabled for this project. Contact Taskro support; this app is set up for immediate email-and-password access.';
  if (/already registered|already been registered/i.test(message)) return 'An account already exists for this email. Please sign in.';
  if (/fetch|network/i.test(message)) return 'Unable to connect. Check your internet connection and try again.';
  if (/rate limit|too many requests|over_email_send_rate_limit|429/i.test(message)) return 'Too many requests. Please wait a few minutes before trying again.';
  if (/same password|different from the old password/i.test(message)) return 'Choose a password you have not used for this account.';
  return message;
}

export type RecoveryState = { status: 'idle' | 'loading' | 'ready' | 'error'; message?: string };

export function passwordResetRedirect() {
  return Platform.OS === 'web'
    ? `${window.location.origin}/onboarding/sign-in?mode=reset`
    : Linking.createURL('/onboarding/sign-in', { queryParams: { mode: 'reset' } });
}

export async function requestPasswordReset(value: string) {
  const email = normalizeEmail(value);
  const { error } = await requireSupabase().auth.resetPasswordForEmail(email, { redirectTo: passwordResetRedirect() });
  if (error) throw error;
}

/** Only a recovery redirect carrying Supabase's tokens can unlock password updates. */
export function recoveryParams(url: string) {
  let parsed: URL;
  try { parsed = new URL(url); } catch { return null; }
  const callback = new URL(passwordResetRedirect());
  if (parsed.protocol !== callback.protocol || parsed.host !== callback.host ||
      parsed.pathname !== callback.pathname || parsed.searchParams.get('mode') !== 'reset') return null;
  const fragment = new URLSearchParams(parsed.hash.slice(1));
  return {
    accessToken: fragment.get('access_token'),
    refreshToken: fragment.get('refresh_token'),
    type: fragment.get('type'),
    error: fragment.get('error_code') || fragment.get('error'),
  };
}

type AuthState = {
  session: Session | null; profile: Profile | null; loading: boolean; error: string | null;
  recovery: RecoveryState; completePasswordReset: (password: string) => Promise<string | null>; cancelPasswordReset: () => Promise<void>;
  refresh: () => Promise<void>; signOut: () => Promise<void>;
  authenticate: (input: { email: string; password: string; name?: string; phone?: string; role?: AccountRole; signup: boolean }) => Promise<void>;
};
const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const revision = useRef(0);
  const verifiedUser = useRef('');
  const authenticating = useRef(false);
  const recoveryActive = useRef(false);
  const [recovery, setRecovery] = useState<RecoveryState>({ status: 'idle' });

  async function sync(next: Session | null) {
    const current = ++revision.current;
    // Revalidating the same account must not unmount the active chat/navigation.
    if (!next || verifiedUser.current !== next.user.id) setLoading(true);
    setSession(next);
    if (recoveryActive.current) {
      setProfile(null);
      setLoading(false);
      return;
    }
    setProfile(previous => previous?.id === next?.user.id ? previous : null);
    setError(null);
    try {
      const loaded = next ? await fetchProfile(next.user.id) : null;
      if (loaded) {
        const denied = profileAccessError(loaded);
        if (denied) throw new Error(denied);
      }
      if (current === revision.current) { verifiedUser.current = loaded?.id || ''; setProfile(loaded); }
    } catch (cause) {
      if (current === revision.current) { verifiedUser.current = ''; setProfile(null); setError(authError(cause)); }
    } finally {
      if (current === revision.current) setLoading(false);
    }
  }

  async function refresh() {
    try {
      const { data, error: cause } = await requireSupabase().auth.getSession();
      if (cause) throw cause;
      await sync(data.session);
    } catch (cause) {
      setError(authError(cause));
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!supabase) {
      void Promise.resolve().then(() => {
        setError('Authentication is unavailable. Please contact Taskro support.');
        setLoading(false);
      });
      return;
    }
    let alive = true;
    let initialized = false;
    const stopRefresh = watchAuthRefresh();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, next) => {
      // Defer database requests until the auth callback has released its lock.
      if (initialized && !authenticating.current && !recoveryActive.current)
        setTimeout(() => { if (alive && !authenticating.current && !recoveryActive.current) void sync(next); }, 0);
    });
    async function handleRecovery(url: string | null) {
      if (!url) return false;
      const params = recoveryParams(url);
      if (!params) return false;
      recoveryActive.current = true;
      revision.current++;
      setProfile(null);
      setLoading(false);
      setRecovery({ status: 'loading' });
      if (Platform.OS === 'web') window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
      if (params.error || params.type !== 'recovery' || !params.accessToken || !params.refreshToken) {
        setRecovery({ status: 'error', message: 'This reset link is invalid or expired. Request a new one.' });
        return true;
      }
      try {
        const { data, error: sessionError } = await requireSupabase().auth.setSession({ access_token: params.accessToken, refresh_token: params.refreshToken });
        if (sessionError || !data.session) throw sessionError ?? new Error('Invalid recovery session.');
        const { data: identity, error: userError } = await requireSupabase().auth.getUser();
        if (userError || !identity.user || identity.user.id !== data.session.user.id) throw userError ?? new Error('Invalid recovery session.');
        const profile = await readAccountProfile(identity.user.id);
        const accessError = profileAccessError(profile);
        if (accessError) throw new Error(accessError);
        if (alive) { setSession(data.session); setRecovery({ status: 'ready' }); }
      } catch {
        await requireSupabase().auth.signOut({ scope: 'local' });
        if (alive) { setSession(null); setRecovery({ status: 'error', message: 'This reset link is invalid or expired. Request a new one.' }); }
      }
      return true;
    }
    const linkSubscription = Linking.addEventListener('url', ({ url }) => { void handleRecovery(url); });
    void (async () => {
      try {
        const url = Platform.OS === 'web' ? window.location.href : await Linking.getInitialURL();
        const handled = await handleRecovery(url);
        initialized = true;
        if (!handled && alive) await refresh();
      } catch (cause) {
        initialized = true;
        if (alive) { setError(authError(cause)); setLoading(false); }
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Invalidate outstanding asynchronous profile loads on unmount.
    return () => { alive = false; revision.current++; subscription.unsubscribe(); linkSubscription.remove(); stopRefresh(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Initialize the auth listener once.
  }, []);

  async function completePasswordReset(password: string) {
    if (!recoveryActive.current || recovery.status !== 'ready') throw new Error('Open a valid reset link before changing your password.');
    if (password.length < 8) throw new Error('Use a password with at least 8 characters.');
    const client = requireSupabase();
    const { error: updateError } = await client.auth.updateUser({ password });
    if (updateError) throw updateError;
    // Global sign-out revokes refresh tokens. Existing access tokens may remain valid until expiry.
    const { error: signOutError } = await client.auth.signOut({ scope: 'global' });
    if (signOutError) await client.auth.signOut({ scope: 'local' });
    recoveryActive.current = false;
    setRecovery({ status: 'idle' });
    await sync(null);
    return signOutError ? 'Password changed. Other sessions could not be revoked; sign out on other devices and sign in again.' : null;
  }

  async function cancelPasswordReset() {
    if (recoveryActive.current) await requireSupabase().auth.signOut({ scope: 'local' });
    recoveryActive.current = false;
    setRecovery({ status: 'idle' });
    await sync(null);
  }

  async function authenticate(input: { email: string; password: string; name?: string; phone?: string; role?: AccountRole; signup: boolean }) {
    if (authenticating.current) return;
    if (input.role && input.role !== appRole) throw new Error('Choose an account for this app.');
    const email = normalizeEmail(input.email);
    if (!input.password || (input.signup && input.password.length < 8)) throw new Error('Use a password with at least 8 characters.');
    const name = input.name?.trim() ?? '';
    if (input.signup && (name.length < 2 || name.length > 120)) throw new Error('Enter your full name (2–120 characters).');
    const phone = input.signup ? normalizeIndianPhone(input.phone ?? '') : undefined;
    authenticating.current = true;
    revision.current++;
    setLoading(true);
    try {
      const client = requireSupabase();
      if (input.signup) {
        const { data, error: cause } = await client.auth.signUp({ email, password: input.password,
          options: { data: { full_name: name, phone, role: appRole } } });
        if (cause) throw cause;
        if (data.user?.identities?.length === 0) throw new Error('An account already exists for this email. Please sign in.');
        if (!data.session) throw new Error('This project requires email confirmation. Please contact Taskro support before trying again.');
      }
      const { data, error: cause } = await client.auth.signInWithPassword({ email, password: input.password });
      if (cause) throw cause;
      await sync(data.session);
    } finally {
      authenticating.current = false;
      setLoading(false);
    }
  }

  async function signOut() {
    await signOutOptionalFirebase();
    const { error: cause } = await requireSupabase().auth.signOut({ scope: 'local' });
    if (cause) throw cause;
    await sync(null);
    router.replace(appEntry);
  }

  // eslint-disable-next-line react-hooks/refs -- Methods access refs only when invoked, never during render.
  return createElement(AuthContext.Provider, { value: { session, profile, loading, error, recovery, completePasswordReset, cancelPasswordReset, refresh, signOut, authenticate } }, children);
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider.');
  return context;
}

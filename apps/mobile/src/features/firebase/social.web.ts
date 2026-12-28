import { GoogleAuthProvider, RecaptchaVerifier, getRedirectResult, signInWithPopup,
  signInWithRedirect, signInWithPhoneNumber, signOut, type ConfirmationResult, type User } from 'firebase/auth';
import type { Session, SupabaseClient } from '@supabase/supabase-js';
import { getFirebaseRuntime } from './client';
import { firebaseSessionEndpoint, readFirebaseConfig } from './config';

export type FirebaseAccountRole = 'customer' | 'hero';
export type FirebaseSocialOptions = { linkExisting?: boolean };
export function isFirebaseSocialEnabled(): boolean {
  return process.env.EXPO_PUBLIC_FIREBASE_SOCIAL_ENABLED === 'true' && Boolean(readFirebaseConfig());
}
async function runtime() {
  const value = await getFirebaseRuntime();
  if (!value) throw new Error('Google and phone sign-in are not configured. Use email and password.');
  await value.auth.authStateReady();
  return value;
}

export async function connectFirebaseIdentity(user: User, role: FirebaseAccountRole, client: SupabaseClient, name?: string, options: FirebaseSocialOptions = {}): Promise<Session> {
  const current = await runtime();
  if (current.auth.currentUser?.uid !== user.uid) throw new Error('The sign-in session changed. Please retry.');
  const idToken = await user.getIdToken(true);
  if (current.auth.currentUser?.uid !== user.uid) throw new Error('The sign-in session changed. Please retry.');
  const existing = await client.auth.getSession();
  const bearer = options.linkExisting ? existing.data.session?.access_token : undefined;
  if (options.linkExisting && !bearer) throw new Error('Sign in with email and password before linking this identity.');
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 20_000);
  try {
    const response = await fetch(firebaseSessionEndpoint(), { method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}) },
      body: JSON.stringify({ idToken, role, ...(name?.trim() || user.displayName ? { name: name?.trim() || user.displayName } : {}),
        ...(user.phoneNumber ? { phone: user.phoneNumber } : {}) }),
      credentials: 'omit', cache: 'no-store', signal: abort.signal });
    if (!response.ok) {
      if (response.status === 409) throw new Error('This identity needs account linking. Sign in with email and password first to link an existing phone number, or contact Taskro support.');
      if (response.status === 401 || response.status === 403) throw new Error('This sign-in cannot access this app. Use the correct customer or TaskHero account.');
      if (response.status === 422) throw new Error('Enter your full name to finish creating this account.');
      if (response.status === 429) throw new Error('Too many requests. Please wait a few minutes.');
      throw new Error('Unable to connect your account. Please retry or use email and password.');
    }
    const result: unknown = await response.json();
    if (!result || typeof result !== 'object') throw new Error('Invalid account response.');
    const tokens = result as Record<string, unknown>;
    if (typeof tokens.access_token !== 'string' || typeof tokens.refresh_token !== 'string' || typeof tokens.userId !== 'string') {
      throw new Error('Invalid linked account session.');
    }
    if (current.auth.currentUser?.uid !== user.uid) throw new Error('The sign-in session changed. Please retry.');
    if (options.linkExisting && tokens.userId !== existing.data.session?.user.id) throw new Error('This identity cannot be linked to your current account.');
    const linked = await client.auth.setSession({ access_token: tokens.access_token, refresh_token: tokens.refresh_token });
    if (linked.error || !linked.data.session || linked.data.session.user.id !== tokens.userId) {
      await client.auth.signOut({ scope: 'local' });
      throw new Error('Unable to establish your Taskro account session.');
    }
    return linked.data.session;
  } catch (error) { await signOut(current.auth).catch(() => {}); throw error; }
  finally { clearTimeout(timer); }
}

/** Browser only: do not run Google OAuth inside an embedded native WebView. */
export async function signInGoogle(role: FirebaseAccountRole, client: SupabaseClient, name?: string, options: FirebaseSocialOptions = {}): Promise<Session | null> {
  const { auth } = await runtime();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    const credential = await signInWithPopup(auth, provider);
    return await connectFirebaseIdentity(credential.user, role, client, name, options);
  } catch (error) {
    if ((error as { code?: string }).code !== 'auth/popup-blocked') throw error;
    await signInWithRedirect(auth, provider);
    return null;
  }
}
export async function resumeGoogleRedirect(role: FirebaseAccountRole, client: SupabaseClient, options: FirebaseSocialOptions = {}): Promise<Session | null> {
  const { auth } = await runtime();
  const result = await getRedirectResult(auth);
  return result ? connectFirebaseIdentity(result.user, role, client, undefined, options) : null;
}
export async function beginPhoneSignIn(phone: string, container: HTMLElement): Promise<{ confirmation: ConfirmationResult; clear: () => void }> {
  const { auth } = await runtime();
  if (!/^\+91[6-9]\d{9}$/.test(phone)) throw new Error('Enter a valid 10-digit Indian mobile number.');
  const verifier = new RecaptchaVerifier(auth, container, { size: 'invisible' });
  try {
    const confirmation = await signInWithPhoneNumber(auth, phone, verifier);
    return { confirmation, clear: () => verifier.clear() };
  } catch (error) { verifier.clear(); throw error; }
}
export async function confirmPhoneSignIn(confirmation: ConfirmationResult, code: string, role: FirebaseAccountRole, client: SupabaseClient, name?: string, options: FirebaseSocialOptions = {}) {
  if (!/^\d{6}$/.test(code.trim())) throw new Error('Enter the 6-digit code sent to your phone.');
  const credential = await confirmation.confirm(code.trim());
  return connectFirebaseIdentity(credential.user, role, client, name, options);
}
export async function signOutOptionalFirebase() {
  if (!readFirebaseConfig()) return;
  const value = await getFirebaseRuntime();
  if (value) await signOut(value.auth);
}

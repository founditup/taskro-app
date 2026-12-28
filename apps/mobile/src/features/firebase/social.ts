import { signOut, type ConfirmationResult, type User } from 'firebase/auth';
import type { Session, SupabaseClient } from '@supabase/supabase-js';
import { getFirebaseRuntime } from './client';
import { readFirebaseConfig } from './config';
export type FirebaseAccountRole = 'customer' | 'hero';
export type FirebaseSocialOptions = { linkExisting?: boolean };
export function isFirebaseSocialEnabled() { return false; }
const unavailable = () => new Error('Google and phone sign-in require native provider configuration. Use email and password.');
export async function connectFirebaseIdentity(_user: User, _role: FirebaseAccountRole, _client: SupabaseClient, _name?: string, _options: FirebaseSocialOptions = {}): Promise<Session> { throw unavailable(); }
export async function signInGoogle(_role: FirebaseAccountRole, _client: SupabaseClient, _name?: string, _options: FirebaseSocialOptions = {}): Promise<Session | null> { throw unavailable(); }
export async function resumeGoogleRedirect(_role: FirebaseAccountRole, _client: SupabaseClient, _options: FirebaseSocialOptions = {}): Promise<Session | null> { return null; }
export async function beginPhoneSignIn(_phone: string, _container: HTMLElement): Promise<{ confirmation: ConfirmationResult; clear: () => void }> { throw unavailable(); }
export async function confirmPhoneSignIn(_confirmation: ConfirmationResult, _code: string, _role: FirebaseAccountRole, _client: SupabaseClient, _name?: string, _options: FirebaseSocialOptions = {}): Promise<Session> { throw unavailable(); }
export async function signOutOptionalFirebase() {
  if (!readFirebaseConfig()) return;
  const value = await getFirebaseRuntime();
  if (value) await signOut(value.auth);
}

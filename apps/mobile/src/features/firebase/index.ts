// Optional identity providers only. Supabase remains the persistent data/email-password session.
export { readFirebaseConfig } from './config';
export { getFirebaseRuntime } from './client';
export { isFirebaseSocialEnabled, signInGoogle, resumeGoogleRedirect, beginPhoneSignIn,
  confirmPhoneSignIn, connectFirebaseIdentity, signOutOptionalFirebase } from './social';
export type { FirebaseAccountRole } from './social';
export type { FirebaseRuntime } from './client';

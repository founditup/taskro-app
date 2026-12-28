import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, initializeAuth, browserSessionPersistence, browserPopupRedirectResolver, setPersistence, type Auth } from 'firebase/auth';
import { readFirebaseConfig } from './config';
export type FirebaseRuntime = { app: FirebaseApp; auth: Auth; projectId: string };
let runtime: Promise<FirebaseRuntime | null> | undefined;
export function getFirebaseRuntime(): Promise<FirebaseRuntime | null> {
  if (!runtime) runtime = initializeRuntime().catch(error => { runtime = undefined; throw error; });
  return runtime;
}
async function initializeRuntime(): Promise<FirebaseRuntime | null> {
  const config = readFirebaseConfig();
  if (!config) return null;
  const name = 'taskro-supabase-bridge';
  const app = getApps().find((candidate: FirebaseApp) => candidate.name === name) || initializeApp(config, name);
  if (app.options.projectId !== config.projectId) throw new Error('Firebase project configuration changed; restart the app.');
  let auth: Auth;
  try { auth = initializeAuth(app, { persistence: browserSessionPersistence, popupRedirectResolver: browserPopupRedirectResolver }); }
  catch (error) {
    if ((error as { code?: string }).code !== 'auth/already-initialized') throw error;
    auth = getAuth(app);
  }
  await setPersistence(auth, browserSessionPersistence);
  return { app, auth, projectId: config.projectId };
}

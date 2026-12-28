export type FirebasePublicConfig = {
  apiKey: string; authDomain: string; projectId: string; appId: string;
  messagingSenderId?: string; storageBucket?: string;
};

/** Expo requires literal process.env references to inline these for web/native. */
export function readFirebaseConfig(): FirebasePublicConfig | null {
  const apiKey = process.env.EXPO_PUBLIC_FIREBASE_API_KEY?.trim();
  const authDomain = process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim();
  const projectId = process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID?.trim();
  const appId = process.env.EXPO_PUBLIC_FIREBASE_APP_ID?.trim();
  if (!apiKey || !authDomain || !projectId || !appId) return null;
  const messagingSenderId = process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID?.trim();
  const storageBucket = process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET?.trim();
  return { apiKey, authDomain, projectId, appId,
    ...(messagingSenderId ? { messagingSenderId } : {}),
    ...(storageBucket ? { storageBucket } : {}) };
}

export function firebaseSessionEndpoint(): string {
  const endpoint = process.env.EXPO_PUBLIC_FIREBASE_SESSION_URL?.trim()
    || 'https://taskro-admin.vercel.app/api/firebase/session';
  const url = new URL(endpoint);
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (url.username || url.password || url.hash || (url.protocol !== 'https:' && !(url.protocol === 'http:' && local))) {
    throw new Error('Firebase session endpoint must use HTTPS.');
  }
  return url.toString();
}

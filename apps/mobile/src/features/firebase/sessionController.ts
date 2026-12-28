import type { FirebaseIdentity } from './token';

export type FirebaseBridgeState =
  | { status: 'disabled' | 'signed-out' | 'connecting'; userId: null; error: null }
  | { status: 'ready'; userId: string; error: null }
  | { status: 'error'; userId: null; error: string };
export type FirebaseSessionAdapter = {
  signIn: (identity: FirebaseIdentity) => Promise<string>;
  signOut: () => Promise<void>;
};

/** Serializes account switches so an old async login cannot outlive logout. */
export function createFirebaseSessionController(adapter: FirebaseSessionAdapter, enabled = true) {
  let state: FirebaseBridgeState = { status: enabled ? 'signed-out' : 'disabled', userId: null, error: null };
  let desired: FirebaseIdentity | null = null;
  let revision = 0, stopped = false;
  let tail = Promise.resolve();
  const listeners = new Set<(state: FirebaseBridgeState) => void>();
  function publish(value: FirebaseBridgeState) {
    state = value;
    for (const listener of listeners) { try { listener(state); } catch { /* Observers cannot break auth cleanup. */ } }
  }
  function schedule(identity: FirebaseIdentity | null) {
    desired = identity;
    const mine = ++revision;
    publish({ status: identity && enabled && !stopped ? 'connecting' : enabled ? 'signed-out' : 'disabled', userId: null, error: null });
    tail = tail.catch(() => {}).then(async () => {
      if (mine !== revision) return;
      try {
        // Clear prior credentials before changing identity; never leave persisted Firebase users behind.
        await adapter.signOut();
        if (mine !== revision || stopped || !enabled || !identity) return;
        const uid = await adapter.signIn(identity);
        if (mine !== revision || stopped) { await adapter.signOut(); return; }
        if (uid !== identity.userId) { await adapter.signOut(); throw new Error('Firebase identity mismatch.'); }
        publish({ status: 'ready', userId: uid, error: null });
      } catch {
        // A partially completed sign-in must never remain usable after failure.
        await adapter.signOut().catch(() => {});
        if (mine === revision && !stopped) publish({ status: 'error', userId: null, error: 'Realtime connection unavailable. Please retry.' });
      }
    });
    return tail;
  }
  return {
    setSession: (identity: FirebaseIdentity | null) => schedule(identity),
    retry: () => schedule(desired),
    getState: () => state,
    subscribe(listener: (state: FirebaseBridgeState) => void) { listeners.add(listener); listener(state); return () => { listeners.delete(listener); }; },
    stop() { stopped = true; listeners.clear(); return schedule(null); },
    settled: () => tail,
  };
}

import { createClient } from '@supabase/supabase-js';
import { sampleDemo, updateDemo, type Action, type Demo } from './model';

export const demoOrigin = () => process.env.EXPO_PUBLIC_DEMO_ORIGIN || 'https://taskroapp-eta.vercel.app';
const roomKey = 'taskro-shared-demo-room';
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function demoSession(search: string) {
  const value = new URLSearchParams(search).get('session');
  return value && uuid.test(value) ? value : '';
}
type Room = { id: string; version: number; state: Demo };
/** A UUID in the shared URL grants access only to this expiring sample scenario. */
export function connectDemo(onState: (state: Demo) => void, onError: (error: string) => void) {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  let closed = false;
  let room: Room | null = null;
  let queue = Promise.resolve();
  let pending = 0;
  const db = url && key ? createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }) : null;
  const rpc = async (name: string, args: Record<string, unknown>): Promise<Room> => {
    if (!db) throw Error('Shared demo configuration is missing.');
    const { data, error } = await db.rpc(name, args);
    if (error) throw Object.assign(Error(error.message), { code: error.code });
    if (!data?.id || data.state?.version !== 1 || !Array.isArray(data.state.tasks) || !Array.isArray(data.state.messages)) throw Error('Invalid shared demo response.');
    return data as Room;
  };
  const publish = (value: Room) => {
    if (closed || (room && value.version < room.version)) return;
    room = value;
    onState(value.state);
  };
  const start = async () => {
    const requested = demoSession(window.location.search);
    let remembered = '';
    try { remembered = window.localStorage.getItem(roomKey) || ''; } catch { /* URL sharing works with storage disabled. */ }
    const id = requested || (uuid.test(remembered) ? remembered : '');
    if (id) {
      try { room = await rpc('read_demo_room', { p_room_id: id }); }
      catch (error) {
        if (requested || (error as { code?: string }).code !== 'P0002') throw error;
      }
    }
    if (!room) room = await rpc('create_demo_room', { p_state: sampleDemo() });
    if (closed) return;
    const next = new URL(window.location.href);
    next.searchParams.set('session', room.id);
    window.history.replaceState(window.history.state, '', next);
    try { window.localStorage.setItem(roomKey, room.id); } catch { /* State is stored remotely. */ }
    if (window.parent !== window) window.parent.postMessage({ channel: 'taskro-demo-session', session: room.id }, new URL('https://taskro-admin.vercel.app').origin);
    publish(room);
  };
  const initial = start().catch(error => { if (!closed) onError(error instanceof Error ? error.message : 'Unable to connect to shared demo.'); });
  const interval = window.setInterval(() => {
    if (!room || pending || closed) return;
    void rpc('read_demo_room', { p_room_id: room.id }).then(value => {
      if (!pending) publish(value);
    }).catch(error => { if (!closed) onError(error.message); });
  }, 1500);
  return {
    send(action: Action) {
      pending++;
      let succeeded = false;
      queue = queue.then(async () => {
        await initial;
        if (!room || closed) throw Error('Shared demo is not connected.');
        for (let attempt = 0; attempt < 4; attempt++) {
          const latest = await rpc('read_demo_room', { p_room_id: room.id });
          const next = updateDemo(latest.state, action);
          try {
            publish(await rpc('update_demo_room', { p_room_id: latest.id, p_expected_version: latest.version, p_state: next }));
            succeeded = true;
            return;
          } catch (error) {
            if ((error as { code?: string }).code !== '40001' || attempt === 3) throw error;
          }
        }
      }).catch(error => { if (!closed) onError(error.message); }).finally(() => { pending--; });
      return queue.then(() => succeeded);
    },
    close() { closed = true; window.clearInterval(interval); },
  };
}

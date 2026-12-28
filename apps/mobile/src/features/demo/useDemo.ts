import { useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { emptyDemo, sampleDemo, updateDemo, type Action, type Demo } from './model';
import { connectDemo } from './bridge';
const key = 'taskro-interactive-demo-v2';
export function useDemo() {
  const [state, setState] = useState<Demo>(emptyDemo);
  const current = useRef(state);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const bridge = useRef<ReturnType<typeof connectDemo> | null>(null);
  useEffect(() => {
    if (Platform.OS === 'web') {
      bridge.current = connectDemo(value => { current.current = value; setState(value); setReady(true); setError(''); }, message => { setError(message); });
      return () => { bridge.current?.close(); bridge.current = null; };
    }
    let live = true;
    const read = async () => { try { const raw = await AsyncStorage.getItem(key); const value = raw ? JSON.parse(raw) : sampleDemo(); if (live && value.version === 1 && Array.isArray(value.tasks) && Array.isArray(value.messages)) { current.current=value; setState(value); } } catch { if (live) setError('Demo storage is unavailable. Changes will last until you leave.'); } finally { if (live) setReady(true); } };
    void read();
    return () => { live = false; };
  }, []);
  const dispatch = (action: Action) => {
    try {
      if (!ready) throw Error('Demo activity is still loading.');
      const next = updateDemo(current.current, action);
      if (bridge.current) { bridge.current.send(action); return true; }
      current.current = next;
      setState(next); setError('');
      void AsyncStorage.setItem(key, JSON.stringify(next)).catch(() => setError('Changes are visible but could not be saved on this device.'));
      return true;
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to update demo.'); return false; }
  };
  const dispatchConfirmed = async (action: Action) => {
    try {
      if (!ready) throw Error('Demo activity is still loading.');
      updateDemo(current.current, action);
      if (bridge.current) return await bridge.current.send(action);
      return dispatch(action);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to update demo.');
      return false;
    }
  };
  return { state, ready, error, dispatch, dispatchConfirmed };
}

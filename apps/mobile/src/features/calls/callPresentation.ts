import { useSyncExternalStore } from 'react';

let active = false;
const listeners = new Set<() => void>();

export function setCallPresentation(next: boolean): void {
  if (active === next) return;
  active = next;
  listeners.forEach(listener => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

const getSnapshot = () => active;
const getServerSnapshot = () => false;

export function useCallPresentation(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

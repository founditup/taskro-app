// Native permissions are requested only after a person chooses a media action.
// Text chat never requires microphone or camera permissions.
export async function requestNativeMedia(video: boolean) {
  const bridge = (window as Window & { ReactNativeWebView?: { postMessage: (value: string) => void } }).ReactNativeWebView;
  if (!bridge) return;
  const id = crypto.randomUUID();
  await new Promise<void>((resolve, reject) => {
    const cleanup = () => { clearTimeout(timer); window.removeEventListener('taskro-native-media-result', listener); };
    const listener = (event: Event) => {
      const value = (event as CustomEvent<{ id: string; granted: boolean }>).detail;
      if (value?.id !== id) return; cleanup();
      if (value.granted) resolve(); else reject(new Error('Media permission was denied. You can still send text messages.'));
    };
    const timer = setTimeout(() => { cleanup(); reject(new Error('Media permission request timed out.')); }, 30000);
    window.addEventListener('taskro-native-media-result', listener);
    bridge.postMessage(JSON.stringify({ type: 'taskro-request-media', id, video }));
  });
}

import Constants from 'expo-constants';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, SafeAreaView, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import WebView from 'react-native-webview';
import { useAuth } from '../../lib/auth';
import { env } from '../../lib/env';
import { Button, Header } from '../customer/ui';
import { endTaskCall, getCall, isUuid } from './signaling';
import { requestCallingPermissions } from './nativePermissions';

// Expo Go already includes WebView. The same first-party WebRTC screen runs
// inside it; tokens are never put in a URL or sent to a third-party origin.
const CALL_ORIGIN = Constants.expoConfig?.extra?.taskroAudience === 'worker'
  ? 'https://taskro-taskheroes.vercel.app'
  : 'https://www.taskro.co.in';
export default function NativeCallScreen() {
  const params = useLocalSearchParams<{ taskId?: string; callId?: string; kind?: string }>();
  const { session } = useAuth();
  const web = useRef<WebView>(null);
  const activeCall = useRef<string | null>(null);
  const [kind, setKind] = useState(params.kind === 'video' ? 'video' : 'voice');
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    void (async () => {
      try {
        if (!session || (!isUuid(params.taskId || '') && !isUuid(params.callId || ''))) throw new Error('Open a call from your task conversation.');
        const existing = params.callId ? await getCall(params.callId) : null;
        const selected = existing?.kind ?? (params.kind === 'video' ? 'video' : 'voice');
        if (live) { setKind(selected); setReady(true); }
      } catch (cause) { if (live) setError(cause instanceof Error ? cause.message : 'Call unavailable.'); }
    })();
    return () => { live = false; if (activeCall.current) void endTaskCall(activeCall.current); };
  // Token refresh is bridged below without remounting an active call.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.taskId, params.callId, params.kind]);
  const query = new URLSearchParams({ nativeCall: '1', kind });
  if (params.taskId) query.set('taskId', params.taskId);
  if (params.callId) query.set('callId', params.callId);
  const url = `${CALL_ORIGIN}/call?${query}`;
  const key = env.supabaseUrl ? `sb-${new URL(env.supabaseUrl).hostname.split('.')[0]}-auth-token` : '';
  const bridge = session && key ? `(() => { if (location.origin === ${JSON.stringify(CALL_ORIGIN)}) { localStorage.setItem(${JSON.stringify(key)}, ${JSON.stringify(JSON.stringify(session))}); window.dispatchEvent(new CustomEvent('taskro-native-session', { detail: ${JSON.stringify({ access_token: session.access_token, refresh_token: session.refresh_token })} })); } return true; })();` : 'true;';
  useEffect(() => { if (ready && session) web.current?.injectJavaScript(bridge); }, [bridge, ready, session]);
  async function close() {
    if (activeCall.current) await endTaskCall(activeCall.current).catch(() => {});
    activeCall.current = null; router.back();
  }
  if (error || !session) return <SafeAreaView style={{ flex: 1, padding: 20, gap: 16 }}><Header title="Task call" /><Text accessibilityRole="alert">{error || 'Sign in to join this call.'}</Text><Button label="Back to conversation" onPress={() => void close()} /></SafeAreaView>;
  if (!ready) return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color="#19964F" /></View>;
  return <SafeAreaView style={{ flex: 1, backgroundColor: '#F6F8F7' }}>
    <WebView ref={web} source={{ uri: url }} originWhitelist={[CALL_ORIGIN]}
      injectedJavaScriptBeforeContentLoaded={bridge} javaScriptEnabled domStorageEnabled
      allowsInlineMediaPlayback mediaPlaybackRequiresUserAction={false} mediaCapturePermissionGrantType="grantIfSameHostElseDeny"
      onShouldStartLoadWithRequest={request => request.url === 'about:blank' || request.url.startsWith(`${CALL_ORIGIN}/`)}
      onLoadEnd={() => web.current?.injectJavaScript(`${bridge} if (location.origin === ${JSON.stringify(CALL_ORIGIN)} && location.pathname !== '/call') location.replace(${JSON.stringify(url)}); true;`)}
      onError={() => setError('The call screen could not load. Check your connection and try again.')}
      onMessage={event => {
        try {
          const message = JSON.parse(event.nativeEvent.data);
          if (new URL(event.nativeEvent.url).origin !== CALL_ORIGIN) return;
          if (message.type === 'taskro-request-media' && isUuid(message.id || '')) void (async () => {
            let granted = true;
            try { await requestCallingPermissions(message.video === true); } catch { granted = false; }
            web.current?.injectJavaScript(`window.dispatchEvent(new CustomEvent('taskro-native-media-result', { detail: ${JSON.stringify({ id: message.id, granted })} })); true;`);
          })();
          if (message.type === 'taskro-close-call') void close();
          if (message.type === 'taskro-call-active' && typeof message.callId === 'string' && isUuid(message.callId)) activeCall.current = message.callId;
          if (message.type === 'taskro-call-ended') activeCall.current = null;
        } catch { /* Ignore unrelated WebView messages. */ }
      }} />
  </SafeAreaView>;
}

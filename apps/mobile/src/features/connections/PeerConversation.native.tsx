import Constants from 'expo-constants';
import { useEffect, useRef, useState } from 'react';
import { SafeAreaView, Text } from 'react-native';
import WebView from 'react-native-webview';
import { router, useLocalSearchParams } from 'expo-router';
import { useAuth } from '../../lib/auth';
import { env } from '../../lib/env';
import { Button, Header } from '../customer/ui';
import { isUuid } from '../calls/signaling';
import type { Role } from './data';
import { requestCallingPermissions } from '../calls/nativePermissions';
import { finishConnectionCall } from '../calls/connectionSignaling';
import { setCallPresentation } from '../calls/callPresentation';

const ORIGIN = Constants.expoConfig?.extra?.taskroAudience === 'worker'
  ? 'https://taskro-taskheroes.vercel.app'
  : 'https://www.taskro.co.in';
export default function NativePeerConversation({ role: _role }: { role: Role }) {
  const { connection, answerCall } = useLocalSearchParams<{ connection?: string; answerCall?: string }>();
  const { session } = useAuth();
  const web = useRef<WebView>(null);
  const activeCall = useRef<string | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    let current = true;
    void (async () => {
      try {
        if (!isUuid(connection || '')) throw new Error('Open an accepted connection to start chatting.');
        if (current) setReady(true);
      } catch (cause) { if (current) setError(cause instanceof Error ? cause.message : 'Conversation unavailable.'); }
    })();
    return () => { current = false; setCallPresentation(false); if (activeCall.current) void finishConnectionCall(activeCall.current).catch(() => {}); };
  }, [connection]);
  const url = `${ORIGIN}/peer-room?nativeCall=1&connection=${encodeURIComponent(connection || '')}${answerCall ? `&answerCall=${encodeURIComponent(answerCall)}` : ''}`;
  const storageKey = env.supabaseUrl ? `sb-${new URL(env.supabaseUrl).hostname.split('.')[0]}-auth-token` : '';
  const bridge = session && storageKey ? `(() => { if (location.origin === ${JSON.stringify(ORIGIN)}) { localStorage.setItem(${JSON.stringify(storageKey)}, ${JSON.stringify(JSON.stringify(session))}); window.dispatchEvent(new CustomEvent('taskro-native-session', { detail: ${JSON.stringify({ access_token: session.access_token, refresh_token: session.refresh_token })} })); } return true; })();` : 'true;';
  useEffect(() => { if (ready) web.current?.injectJavaScript(bridge); }, [bridge, ready]);
  if (!session || error) return <SafeAreaView style={{ flex: 1, padding: 20, gap: 16 }}><Header title="Connection"/><Text accessibilityRole="alert">{error || 'Sign in to open your connection.'}</Text><Button label="Back to connections" onPress={() => router.back()}/></SafeAreaView>;
  if (!ready) return <SafeAreaView><Text>Preparing your secure conversation…</Text></SafeAreaView>;
  return <SafeAreaView style={{ flex: 1 }}><WebView ref={web} source={{ uri: url }} originWhitelist={[ORIGIN]}
    javaScriptEnabled domStorageEnabled injectedJavaScriptBeforeContentLoaded={bridge}
    allowsInlineMediaPlayback mediaPlaybackRequiresUserAction={false} mediaCapturePermissionGrantType="grantIfSameHostElseDeny"
    onShouldStartLoadWithRequest={request => request.url === 'about:blank' || request.url.startsWith(`${ORIGIN}/`)}
    onLoadEnd={() => web.current?.injectJavaScript(`${bridge} if (location.origin === ${JSON.stringify(ORIGIN)} && location.pathname !== '/peer-room') location.replace(${JSON.stringify(url)}); true;`)}
    onError={() => setError('The secure conversation could not load. Check your connection and try again.')}
    onMessage={event => {
      try {
        const message = JSON.parse(event.nativeEvent.data);
        if (new URL(event.nativeEvent.url).origin !== ORIGIN) return;
        if (message.type === 'taskro-connection-call') {
          activeCall.current = isUuid(message.id || '') ? message.id : null;
          setCallPresentation(activeCall.current !== null);
        }
        if (message.type === 'taskro-close-peer') router.back();
        if (message.type === 'taskro-request-media' && isUuid(message.id || '')) void (async () => {
          let granted = true;
          try {
            await requestCallingPermissions(message.video === true);
          } catch { granted = false; }
          web.current?.injectJavaScript(`window.dispatchEvent(new CustomEvent('taskro-native-media-result', { detail: ${JSON.stringify({ id: message.id, granted })} })); true;`);
        })();
      } catch { /* Ignore unrelated messages. */ }
    }}/></SafeAreaView>;
}

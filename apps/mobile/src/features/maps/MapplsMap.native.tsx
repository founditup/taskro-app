import Constants from 'expo-constants';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import WebView from 'react-native-webview';
import { isValidCoordinates } from './google';
import type { MapplsMapProps } from './types';

const origin = Constants.expoConfig?.extra?.taskroAudience === 'worker'
  ? 'https://taskro-taskheroes.vercel.app' : 'https://taskroapp-eta.vercel.app';
const uri = origin + '/map-host';
const source = { uri };
function trusted(url: string) { return url === uri || url === uri + '/'; }

export function MapplsMap({points, route, height = 260, interactive = true, showTraffic = false, onPick}: MapplsMapProps) {
  const web = useRef<WebView>(null);
  const [failed, setFailed] = useState(false);
  const ready = useRef(false);
  const model = JSON.stringify({ points: points.map(({id, label, latitude, longitude}) => ({id, label, latitude, longitude})), route, interactive, showTraffic, picking: interactive && !!onPick });
  const sync = useCallback(() => {
    web.current?.injectJavaScript('window.dispatchEvent(new CustomEvent("taskro-map",{detail:' + model + '}));true;');
  }, [model]);
  useEffect(() => { if (ready.current) sync(); }, [sync]);
  return <View style={{height}}>
    <WebView ref={web} source={source} originWhitelist={['*']} setSupportMultipleWindows={false}
      onShouldStartLoadWithRequest={request => request.isTopFrame === false || trusted(request.url)}
      onLoadStart={() => { ready.current = false; setFailed(false); }}
      onError={() => setFailed(true)} onHttpError={event => { if (trusted(event.nativeEvent.url)) setFailed(true); }}
      onMessage={({nativeEvent}) => {
        if (!trusted(nativeEvent.url)) return;
        try {
          const message = JSON.parse(nativeEvent.data);
          if (message?.type === 'ready') { ready.current = true; sync(); }
          if (message?.type === 'pick' && ready.current && interactive && isValidCoordinates(message.latitude, message.longitude)) onPick?.(message.latitude, message.longitude);
        } catch { /* Ignore malformed bridge events. */ }
      }}/>
    {failed && <Text accessibilityRole="alert">Google Maps could not load. Check your connection.</Text>}
  </View>;
}

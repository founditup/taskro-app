import { useEffect, useState } from 'react';
import { useWindowDimensions } from 'react-native';
import { GoogleMap } from './GoogleMap.web';
import type { MapplsMapProps } from './types';

function post(message: object) {
  (window as Window & { ReactNativeWebView?: { postMessage(data: string): void } })
    .ReactNativeWebView?.postMessage(JSON.stringify(message));
}

type Model = Pick<MapplsMapProps, 'points' | 'route' | 'interactive' | 'showTraffic'> & { picking: boolean };

export default function MapHost() {
  const [model, setModel] = useState<Model>({ points: [], picking: false });
  const { height } = useWindowDimensions();
  useEffect(() => {
    const receive = (event: Event) => setModel((event as CustomEvent<Model>).detail);
    window.addEventListener('taskro-map', receive);
    post({ type: 'ready' });
    return () => window.removeEventListener('taskro-map', receive);
  }, []);
  return <GoogleMap {...model} height={height} onPick={model.picking ? (latitude, longitude) => post({ type: 'pick', latitude, longitude }) : undefined}/>;
}

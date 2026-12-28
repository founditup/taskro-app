'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { FeatureCollection, LineString } from 'geojson';
import type { Map as GLMap, Marker, GeoJSONSource } from 'maplibre-gl';
import { DEFAULT_CENTER, DEFAULT_STYLE_URL, isValidCoordinate, normalizePick, validPoints, type MapCoordinate, type MapPick, type MapPoint } from './coordinates';

type Engine = typeof import('maplibre-gl');
let enginePromise: Promise<Engine> | undefined;
function loadEngine(): Promise<Engine> {
  // Share in-flight imports across mounts (including StrictMode replay).
  enginePromise ??= import('maplibre-gl').catch(error => {
    enginePromise = undefined;
    throw error;
  });
  return enginePromise;
}
export interface BrowserMapProps {
  styleUrl?: string;
  points?: readonly MapPoint[];
  /** Actual route geometry in [longitude, latitude] order. No route is inferred. */
  route?: readonly MapCoordinate[];
  height?: CSSProperties['height'];
  interactive?: boolean;
  /** Final coordinates only: map click or marker dragend. */
  onPick?: (coordinate: MapPick) => void;
  className?: string;
  ariaLabel?: string;
}
const EMPTY_POINTS: readonly MapPoint[] = [];
const EMPTY_ROUTE: readonly MapCoordinate[] = [];
const SOURCE = 'taskro-route';

export function BrowserMap({ styleUrl = DEFAULT_STYLE_URL, points = EMPTY_POINTS, route = EMPTY_ROUTE,
  height = 320, interactive = false, onPick, className, ariaLabel = 'Location map' }: BrowserMapProps) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<GLMap | null>(null);
  const engineRef = useRef<Engine | null>(null);
  const markers = useRef(new Map<string, { marker: Marker; element: HTMLButtonElement; lng: number; lat: number }>());
  const canPick = interactive && Boolean(onPick);
  const latest = useRef({ interactive, onPick });
  latest.current = { interactive, onPick };
  const [attempt, setAttempt] = useState(0);
  const [generation, setGeneration] = useState(0);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  // Primitive keys prevent equivalent parent arrays from resetting markers or the camera.
  const pointKey = JSON.stringify(validPoints(points));
  const routeKey = JSON.stringify(route.every(isValidCoordinate) ? route : []);

  useEffect(() => {
    let disposed = false;
    let map: GLMap | undefined;
    let observer: ResizeObserver | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const clearTimer = () => { if (timer) clearTimeout(timer); };
    const fail = () => { if (!disposed) { clearTimer(); setStatus('error'); } };
    setStatus('loading');
    const start = async () => {
      try {
        if (!styleUrl.trim()) throw new Error('A style URL is required');
        const engine = await loadEngine();
        if (disposed || !container.current) return;
        engineRef.current = engine;
        map = new engine.Map({ container: container.current, style: styleUrl,
          center: [...DEFAULT_CENTER], zoom: 12, interactive: latest.current.interactive, attributionControl: { compact: false } });
        mapRef.current = map;
        const current = map;
        current.on('click', event => {
          if (!latest.current.interactive || !latest.current.onPick) return;
          const pick = normalizePick(event.lngLat.lng, event.lngLat.lat);
          if (pick) latest.current.onPick?.(pick);
        });
        current.on('error', fail);
        current.on('load', () => {
          if (disposed) return;
          clearTimer();
          setStatus('ready');
          setGeneration(value => value + 1);
        });
        timer = setTimeout(fail, 25000);
        if (typeof ResizeObserver !== 'undefined') {
          observer = new ResizeObserver(() => { if (!disposed) current.resize(); });
          observer.observe(container.current);
        } else window.addEventListener('resize', resize);
        if (current.loaded()) { clearTimer(); setStatus('ready'); setGeneration(value => value + 1); }
      } catch { fail(); }
    };
    function resize() { if (!disposed) map?.resize(); }
    void start();
    return () => {
      disposed = true;
      clearTimer();
      observer?.disconnect();
      window.removeEventListener('resize', resize);
      for (const { marker } of markers.current.values()) marker.remove();
      markers.current.clear();
      if (mapRef.current === map) mapRef.current = null;
      map?.remove();
    };
  }, [styleUrl, attempt]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    for (const handler of [map.boxZoom, map.doubleClickZoom, map.dragPan, map.dragRotate,
      map.keyboard, map.scrollZoom, map.touchZoomRotate, map.touchPitch]) {
      if (interactive) handler.enable(); else handler.disable();
    }
  }, [interactive, generation]);

  useEffect(() => {
    const map = mapRef.current;
    const engine = engineRef.current;
    if (!map || !engine || !map.isStyleLoaded()) return;
    const cleanPoints = JSON.parse(pointKey) as MapPoint[];
    const cleanRoute = JSON.parse(routeKey) as MapCoordinate[];
    const ids = new Set(cleanPoints.map(point => point.id));
    for (const [id, entry] of markers.current) {
      if (!ids.has(id)) { entry.marker.remove(); markers.current.delete(id); }
    }
    cleanPoints.forEach((point, index) => {
      let entry = markers.current.get(point.id);
      if (!entry) {
        const element = document.createElement('button');
        element.type = 'button';
        element.className = 'taskro-map-marker';
        // Inline essentials keep markers usable when only MapLibre's global CSS is imported.
        Object.assign(element.style, { width: '34px', height: '34px', borderRadius: '50%',
          background: '#306D38', color: '#fff', border: '3px solid white',
          boxShadow: '0 2px 8px #0005', font: '700 14px system-ui', padding: '0' });
        element.addEventListener('click', event => {
          event.stopPropagation();
          if (!latest.current.interactive || !latest.current.onPick) return;
          const position = markers.current.get(point.id)?.marker.getLngLat();
          if (!position) return;
          const pick = normalizePick(position.lng, position.lat);
          if (pick) latest.current.onPick?.(pick);
        });
        const marker = new engine.Marker({ element, draggable: canPick })
          .setLngLat([point.lng, point.lat]).addTo(map);
        marker.on('dragend', () => {
          if (!latest.current.interactive || !latest.current.onPick) return;
          const position = marker.getLngLat();
          const pick = normalizePick(position.lng, position.lat);
          if (pick) latest.current.onPick?.(pick);
        });
        entry = { marker, element, lng: point.lng, lat: point.lat };
        markers.current.set(point.id, entry);
      }
      if (entry.lng !== point.lng || entry.lat !== point.lat) {
        entry.marker.setLngLat([point.lng, point.lat]);
        entry.lng = point.lng;
        entry.lat = point.lat;
      }
      entry.marker.setDraggable(canPick);
      entry.element.textContent = String(index + 1);
      entry.element.title = point.label ?? `Location ${index + 1}`;
      entry.element.setAttribute('aria-label', entry.element.title);
      entry.element.disabled = !canPick;
      entry.element.style.cursor = canPick ? 'grab' : 'default';
    });
    const data: FeatureCollection<LineString> = { type: 'FeatureCollection', features:
      cleanRoute.length >= 2 ? [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: cleanRoute.map(c => [...c]) } }] : [] };
    const source = map.getSource(SOURCE) as GeoJSONSource | undefined;
    if (source) source.setData(data);
    else {
      map.addSource(SOURCE, { type: 'geojson', data });
      map.addLayer({ id: SOURCE, type: 'line', source: SOURCE,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#306D38', 'line-width': 5, 'line-opacity': 0.85 } });
    }
  }, [pointKey, routeKey, canPick, generation]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;
    const coordinates: MapCoordinate[] = [
      ...(JSON.parse(pointKey) as MapPoint[]).map(p => [p.lng, p.lat] as const),
      ...JSON.parse(routeKey) as MapCoordinate[]
    ];
    if (!coordinates.length) map.jumpTo({ center: [...DEFAULT_CENTER], zoom: 12 });
    else {
      const first = coordinates[0]!;
      const bounds = new engineRef.current!.LngLatBounds([...first], [...first]);
      coordinates.forEach(c => bounds.extend([...c]));
      map.fitBounds(bounds, { padding: 48, maxZoom: 15, duration: 0 });
    }
  }, [pointKey, routeKey, generation]);

  return <div className={className} aria-label={ariaLabel} aria-busy={status === 'loading'}
    style={{ position: 'relative', width: '100%', height, minHeight: 160, overflow: 'hidden', borderRadius: 16, background: '#edf5f0' }}>
    <div ref={container} style={{ position: 'absolute', inset: 0 }} />
    {status !== 'ready' && <div role={status === 'error' ? 'alert' : 'status'}
      style={{ position: 'absolute', top: 12, left: 12, right: 12, zIndex: 2, background: 'white', color: '#16382c', padding: 12, borderRadius: 8 }}>
      {status === 'loading' ? 'Loading map…' : <>Map unavailable. <button type="button" onClick={() => setAttempt(n => n + 1)}>Retry map</button></>}
    </div>}
  </div>;
}

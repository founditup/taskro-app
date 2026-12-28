import type { MapPoint, PlaceSuggestion, RouteSummary } from './types';

/** Public Photon is for very occasional searches, without availability guarantees.
 * https://github.com/komoot/photon#demo-server
 * API: https://github.com/komoot/photon/blob/master/docs/api-v1.md
 * Render attribution to OpenStreetMap contributors in the calling UI.
 */
export const OPEN_SERVICE_NOTICE = 'Public map services are best effort and may be unavailable. Routes are estimates, without live traffic. © OpenStreetMap contributors';
export type OpenServiceOptions = { endpoint?: string };

const SEARCH_ENDPOINT = 'https://photon.komoot.io/api/';
const TIMEOUT_MS = 8000;
const CACHE_LIMIT = 100;
const cache = new Map<string, { expires: number; value: unknown }>();
const pending = new Map<string, Promise<unknown>>();
// A single budget across endpoints avoids an unbounded queue or endpoint rotation.
const lastStarted = { search: -Infinity, route: -Infinity };

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null ? value as Record<string, unknown> : null;
}
function numeric(value: unknown): number | null {
  if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}
function pair(value: unknown): [number, number] | null {
  if (!Array.isArray(value) || value.length !== 2) return null;
  const lng = numeric(value[0]);
  const lat = numeric(value[1]);
  return lng !== null && lat !== null && Math.abs(lng) <= 180 && Math.abs(lat) <= 90 ? [lng, lat] : null;
}
function text(value: unknown): string { return typeof value === 'string' ? value.trim() : ''; }
function endpoint(value: unknown): URL | null {
  try {
    if (typeof value !== 'string' || !value.trim()) return null;
    const url = new URL(value.trim());
    return url.protocol === 'https:' && !url.username && !url.password && !url.search && !url.hash ? url : null;
  } catch { return null; }
}
function clone<T>(value: T): T { return JSON.parse(JSON.stringify(value)) as T; }

async function request<T>(url: string, kind: 'search' | 'route', fallback: T, parse: (value: unknown) => T): Promise<T> {
  const key = `${kind}:${url}`;
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return clone(hit.value as T);
  cache.delete(key);
  const existing = pending.get(key);
  if (existing) return clone(await existing as T);
  // Drop excess requests rather than queueing stale searches. Caller should debounce.
  if (Date.now() - lastStarted[kind] < 1000) return fallback;
  lastStarted[kind] = Date.now();
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const work = (async () => {
    let value = fallback;
    let success = false;
    try {
      value = await Promise.race([
        (async () => {
          const response = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
          if (!response.ok) throw new Error('Public map service unavailable');
          return parse(await response.json());
        })(),
        new Promise<T>((resolve) => { timer = setTimeout(() => { controller.abort(); resolve(fallback); }, TIMEOUT_MS); }),
      ]);
      success = !controller.signal.aborted;
    } catch { /* Best effort: never invent a result on failure. */ }
    finally { if (timer !== undefined) clearTimeout(timer); }
    cache.set(key, { value, expires: Date.now() + (success ? 300000 : 5000) });
    while (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value!);
    return value;
  })();
  pending.set(key, work);
  try { return clone(await work); } finally { pending.delete(key); }
}

/** India-filtered search, biased (not restricted) to Coimbatore. No API key.
 * Coordinates from public JSON may be numeric strings; blank/nonfinite/out-of-range values are rejected.
 */
export async function searchOpenPlaces(query: string, options: OpenServiceOptions = {}): Promise<PlaceSuggestion[]> {
  if (typeof query !== 'string') return [];
  const q = query.trim().replace(/\s+/g, ' ');
  if (q.length < 3 || q.length > 200) return [];
  const url = endpoint(options.endpoint ?? SEARCH_ENDPOINT);
  if (!url) return [];
  url.search = new URLSearchParams({ q, lon: '76.9558', lat: '11.0168', countrycode: 'IN', limit: '5', lang: 'en' }).toString();
  return request(url.toString(), 'search', [], data => {
    const features = record(data)?.features;
    if (!Array.isArray(features)) return [];
    const results: PlaceSuggestion[] = [];
    const seen = new Set<string>();
    for (const feature of features.slice(0, 100)) {
      const f = record(feature);
      const geometry = record(f?.geometry);
      const coords = geometry?.type === 'Point' ? pair(geometry.coordinates) : null;
      const props = record(f?.properties);
      if (!coords || !props || text(props.countrycode).toUpperCase() !== 'IN') continue;
      const parts = [props.name, [text(props.housenumber), text(props.street)].filter(Boolean).join(' '), props.district, props.city, props.state, props.postcode, props.country].map(text).filter(Boolean);
      const address = [...new Set(parts)].join(', ');
      if (!address) continue;
      const id = `photon:${text(props.osm_type)}:${String(props.osm_id ?? '')}:${coords.join(',')}`;
      if (seen.has(id)) continue;
      seen.add(id);
      results.push({ id, label: text(props.name) || text(props.street) || address, address, longitude: coords[0], latitude: coords[1] });
      if (results.length === 5) break;
    }
    return results;
  });
}

/** Pass an HTTPS OSRM server base URL (not /route/v1/driving).
 * No default: main integration must select a service suitable for its usage.
 * https://router.project-osrm.org is ONLY a limited non-commercial demo:
 * <=1 request/sec, no uptime/latency/data guarantees. Per-client throttling here
 * cannot enforce an app-wide budget. Attribute OSRM + OSM, provide a fix-map link,
 * and use an identifying User-Agent/correct Referer in the host integration.
 * https://github.com/Project-OSRM/osrm-backend/wiki/Demo-server
 * https://routing.openstreetmap.de/about.html (requests are logged by operator)
 * https://project-osrm.org/docs/v5.24.0/api/#route-service
 */
export async function fetchOpenRoute(points: MapPoint[], options: OpenServiceOptions = {}): Promise<RouteSummary | null> {
  const url = endpoint(options.endpoint);
  if (!url || !Array.isArray(points) || points.length < 2 || points.length > 25) return null;
  const coordinates = points.map(point => point && pair([point.longitude, point.latitude]));
  if (coordinates.some(point => !point)) return null;
  url.pathname = `${url.pathname.replace(/\/$/, '')}/route/v1/driving/${coordinates.map(point => point!.join(',')).join(';')}`;
  url.search = 'overview=full&geometries=geojson&steps=false&alternatives=false&generate_hints=false';
  return request(url.toString(), 'route', null, data => {
    const body = record(data);
    if (body?.code !== 'Ok' || !Array.isArray(body.routes)) return null;
    const route = record(body.routes[0]);
    const geometry = record(route?.geometry);
    const distance = numeric(route?.distance);
    const duration = numeric(route?.duration);
    if (distance === null || duration === null || distance < 0 || duration < 0 || geometry?.type !== 'LineString' || !Array.isArray(geometry.coordinates) || geometry.coordinates.length < 2 || geometry.coordinates.length > 100000) return null;
    const path = geometry.coordinates.map(pair);
    if (path.some(point => !point)) return null;
    return { coordinates: path as [number, number][], distanceKm: distance / 1000, durationMin: duration / 60 };
  });
}

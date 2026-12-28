export interface ParsedGoogleMapsInput {
  url: string;
  embedUrl?: string;
  latitude?: number;
  longitude?: number;
  coordinateSource: 'exact' | 'view-center' | 'none';
}
export interface GoogleMapsLocation {
  lat: number;
  lng: number;
  googleMapsUrl?: string | undefined;
  googleMapsEmbedUrl?: string | undefined;
}
const HOSTS = new Set(['google.com', 'www.google.com', 'maps.google.com', 'google.co.in', 'www.google.co.in', 'maps.google.co.in']);
const NUMBER = '[+-]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)';
const PAIR = new RegExp(`^\\s*(${NUMBER})\\s*,\\s*(${NUMBER})\\s*$`);
function coordinates(lat: string, lng: string) {
  const latitude = Number(lat), longitude = Number(lng);
  return Number.isFinite(latitude) && Number.isFinite(longitude) && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180
    ? { latitude, longitude } : null;
}

/** Parse only; short links are never fetched or resolved. HTML is never inserted into the DOM. */
export function parseGoogleMapsInput(input: string): ParsedGoogleMapsInput | null {
  let original = input.trim();
  const copiedCoordinates = PAIR.exec(original);
  if (copiedCoordinates) {
    const exact = coordinates(copiedCoordinates[1]!, copiedCoordinates[2]!);
    return exact ? {url:`https://www.google.com/maps/search/?api=1&query=${exact.latitude},${exact.longitude}`, ...exact, coordinateSource:'exact'} : null;
  }
  if (original.startsWith('<')) {
    // Accept one iframe wrapper, extracting only its quoted src attribute.
    const iframe = /^<iframe\b((?:[^>"']|"[^"]*"|'[^']*')*)>\s*<\/iframe>$/i.exec(original);
    if (!iframe) return null;
    const attrs = iframe[1]!;
    const attributes = /([^\s=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s]+)))?/g;
    const sources: string[] = [];
    for (const attr of attrs.matchAll(attributes)) {
      if (attr[1]!.toLowerCase() === 'src') {
        if (attr[2] === undefined && attr[3] === undefined) return null;
        sources.push(attr[2] ?? attr[3]!);
      }
    }
    if (sources.length !== 1) return null;
    original = sources[0]!.replace(/&amp;/gi, '&');
  }
  // Reject browser URL normalization ambiguities, credentials and nonstandard ports.
  if (!/^https:\/\//i.test(original) || /[\s\\<>\u0000-\u001f\u007f]/.test(original)) return null;
  let url: URL;
  try { url = new URL(original); } catch { return null; }
  if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;
  const authority = original.slice(original.indexOf('//') + 2).split(/[/?#]/)[0]!;
  if (authority.includes('@')) return null;
  const short = url.hostname === 'maps.app.goo.gl' && /^\/[A-Za-z0-9_-]+\/?$/.test(url.pathname)
    || url.hostname === 'goo.gl' && /^\/maps\/[A-Za-z0-9_-]+\/?$/.test(url.pathname);
  if (short) return { url: original, coordinateSource: 'none' };
  if (!HOSTS.has(url.hostname) || (!/^\/maps(?:\/|$)/.test(url.pathname) && !(url.hostname.startsWith('maps.google.') && url.pathname === '/' && (url.searchParams.has('q') || url.searchParams.has('query'))))) return null;
  const embed = /^\/maps\/embed\/?$/.test(url.pathname);
  const result: ParsedGoogleMapsInput = { url: original, coordinateSource: 'none', ...(embed ? { embedUrl: original } : {}) };
  // Share embed pb is opaque; do not infer a selected place from its internal camera fields.
  if (embed && url.searchParams.has('pb')) return result;
  for (const key of ['q', 'query']) {
    const pair = PAIR.exec((url.searchParams.get(key) ?? '').replace(/^loc:/i, ''));
    if (pair) {
      const exact = coordinates(pair[1]!, pair[2]!);
      return exact ? { ...result, ...exact, coordinateSource: 'exact' } : null;
    }
  }
  let path: string;
  try { path = decodeURIComponent(url.pathname); } catch { return null; }
  const pinned = new RegExp(`!3d(${NUMBER})!4d(${NUMBER})(?=!|/|$)`).exec(path);
  if (pinned) {
    const exact = coordinates(pinned[1]!, pinned[2]!);
    return exact ? { ...result, ...exact, coordinateSource: 'exact' } : null;
  }
  const camera = new RegExp(`@(${NUMBER}),(${NUMBER})(?=,|/|$)`).exec(path);
  if (camera) {
    const center = coordinates(camera[1]!, camera[2]!);
    return center ? { ...result, ...center, coordinateSource: 'view-center' } : null;
  }
  return result;
}
function coordinateQuery(point: GoogleMapsLocation): string {
  if (!coordinates(String(point.lat), String(point.lng))) throw new RangeError('Invalid map coordinates');
  return `${point.lat},${point.lng}`;
}
export function googleMapsOpenUrl(point: GoogleMapsLocation): string {
  const parsed = point.googleMapsUrl ? parseGoogleMapsInput(point.googleMapsUrl) : null;
  if (parsed && !parsed.embedUrl) return parsed.url;
  return `https://www.google.com/maps/search/?api=1&query=${coordinateQuery(point)}`;
}
/** Legacy keyless coordinate preview; no Maps JavaScript SDK is loaded. */
export function googleMapsEmbedUrl(point: GoogleMapsLocation): string {
  const parsed = point.googleMapsEmbedUrl ? parseGoogleMapsInput(point.googleMapsEmbedUrl) : null;
  if (parsed?.embedUrl) return parsed.embedUrl;
  return `https://maps.google.com/maps?q=${coordinateQuery(point)}&z=16&output=embed`;
}

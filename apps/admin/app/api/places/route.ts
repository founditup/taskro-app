import { NextRequest, NextResponse } from 'next/server';

const origins = new Set(['https://taskroapp-eta.vercel.app', 'https://taskro-app.vercel.app', 'https://taskro-taskheroes.vercel.app', 'https://taskro-admin.vercel.app', 'https://www.taskro.co.in', 'https://taskro.co.in']);
export async function GET(request: NextRequest) {
  const origin = request.headers.get('origin');
  const headers: Record<string, string> = { Vary: 'Origin', 'Cache-Control': 'no-store' };
  if (origin && origins.has(origin)) headers['Access-Control-Allow-Origin'] = origin;
  if (origin && !origins.has(origin) && !/^http:\/\/localhost:\d+$/.test(origin)) return NextResponse.json({ error: 'Origin not allowed' }, { status: 403, headers });
  if (origin?.startsWith('http://localhost:')) headers['Access-Control-Allow-Origin'] = origin;
  const query = request.nextUrl.searchParams.get('q')?.trim() || '';
  const placeId = request.nextUrl.searchParams.get('place_id') || '';
  const autocomplete = request.nextUrl.searchParams.get('mode') === 'autocomplete';
  if (placeId && !/^[A-Za-z0-9_=-]{5,512}$/.test(placeId)) return NextResponse.json({ error: 'Invalid place' }, { status: 400, headers });
  if (!placeId && (query.length < 3 || query.length > 200)) return NextResponse.json({ error: 'Enter a place name' }, { status: 400, headers });
  // Web-service keys stay server-side and must be configured independently of browser keys.
  const key = process.env.GOOGLE_MAPS_SERVER_API_KEY?.trim();
  if (!key) return NextResponse.json({ error: 'Google address search is not configured', code: 'GOOGLE_SERVER_KEY_MISSING' }, { status: 503, headers });
  if (placeId || autocomplete) {
    try {
      const response = await fetch(placeId ? `https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}?languageCode=en&regionCode=IN` : 'https://places.googleapis.com/v1/places:autocomplete', {
        method: placeId ? 'GET' : 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': key,
          'X-Goog-FieldMask': placeId ? 'id,formattedAddress,location' : 'suggestions.placePrediction.placeId,suggestions.placePrediction.text,suggestions.placePrediction.structuredFormat' },
        ...(placeId ? {} : { body: JSON.stringify({ input: query, includedRegionCodes: ['in'], languageCode: 'en',
          locationBias: { circle: { center: { latitude: 11.0168, longitude: 76.9558 }, radius: 30000 } } }) }),
        signal: AbortSignal.timeout(8000), cache: 'no-store',
      });
      if (!response.ok) return NextResponse.json({ error: 'Google place lookup is unavailable', code: 'GOOGLE_LOOKUP_DENIED' }, { status: 503, headers });
      const data = await response.json();
      if (placeId) {
        const latitude = data.location?.latitude, longitude = data.location?.longitude;
        if (typeof latitude !== 'number' || !Number.isFinite(latitude) || Math.abs(latitude) > 90 || typeof longitude !== 'number' || !Number.isFinite(longitude) || Math.abs(longitude) > 180 || !data.formattedAddress || data.id !== placeId) throw Error('Invalid place details');
        return NextResponse.json({ place: { id: data.id, label: data.formattedAddress, address: data.formattedAddress, latitude, longitude } }, { headers });
      }
      const places = (Array.isArray(data.suggestions) ? data.suggestions : []).flatMap((item: { placePrediction?: { placeId?: string; text?: { text?: string }; structuredFormat?: { mainText?: { text?: string } } } }) => {
        const place = item.placePrediction;
        return place?.placeId && place.text?.text ? [{ id: place.placeId, label: place.structuredFormat?.mainText?.text || place.text.text, address: place.text.text }] : [];
      }).slice(0, 5);
      return NextResponse.json({ places }, { headers });
    } catch { return NextResponse.json({ error: 'Google place lookup timed out. Please retry.', code: 'GOOGLE_LOOKUP_UNAVAILABLE' }, { status: 503, headers }); }
  }
  const upstream = new URL('https://maps.googleapis.com/maps/api/geocode/json');
  upstream.search = new URLSearchParams({ address: query, components: 'country:IN', bounds: '10.8,76.7|11.3,77.3', language: 'en', key }).toString();
  try {
    const response = await fetch(upstream, { signal: AbortSignal.timeout(8000), cache: 'no-store' });
    if (!response.ok) throw Error('Google search unavailable');
    const data = await response.json();
    if (data.status === 'ZERO_RESULTS') return NextResponse.json({ places: [] }, { headers });
    if (data.status !== 'OK' || !Array.isArray(data.results)) {
      return NextResponse.json({ error: 'Google address search is unavailable. Check Google API authorization.', code: 'GOOGLE_LOOKUP_DENIED' }, { status: 503, headers });
    }
    const places = data.results.flatMap((place: { place_id?: string; formatted_address?: string; geometry?: { location?: { lat?: number; lng?: number } } }) => {
      const latitude = place.geometry?.location?.lat, longitude = place.geometry?.location?.lng;
      if (typeof latitude !== 'number' || !Number.isFinite(latitude) || Math.abs(latitude) > 90 || typeof longitude !== 'number' || !Number.isFinite(longitude) || Math.abs(longitude) > 180 || !place.formatted_address || !place.place_id) return [];
      return [{ id: place.place_id, label: place.formatted_address, address: place.formatted_address, latitude, longitude }];
    }).slice(0, 5);
    return NextResponse.json({ places }, { headers: { ...headers, 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ error: 'Google address search is temporarily unavailable', code: 'GOOGLE_LOOKUP_UNAVAILABLE' }, { status: 503, headers });
  }
}

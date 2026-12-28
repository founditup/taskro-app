import type { MapPoint, PlaceSuggestion, RouteSummary } from "./types";

export const GOOGLE_MAPS_WEB_KEY = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY?.trim() || process.env.EXPO_PUBLIC_GOOGLE_MAPS_WEB_API_KEY?.trim() || "";
export const googleWebSelected = (Boolean(process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY?.trim()) || process.env.EXPO_PUBLIC_MAP_PROVIDER === "google") && GOOGLE_MAPS_WEB_KEY.length > 0;

declare global {
  interface Window {
    google?: any;
    __taskroGoogleMaps?: Promise<void>;
    __taskroGoogleMapsReady?: () => void;
    gm_authFailure?: () => void;
  }
}

export function isValidCoordinates(latitude: unknown, longitude: unknown): boolean {
  return typeof latitude === "number" && Number.isFinite(latitude) && Math.abs(latitude) <= 90
    && typeof longitude === "number" && Number.isFinite(longitude) && Math.abs(longitude) <= 180;
}

const authListeners = new Set<() => void>();
let authFailed = false;
let authInstalled = false;
export function onGoogleMapsAuthFailure(listener: () => void) {
  authListeners.add(listener);
  return () => { authListeners.delete(listener); };
}

export function loadGoogleMaps(): Promise<void> {
  if (!googleWebSelected || typeof window === "undefined") return Promise.reject(new Error("Google Maps is not configured"));
  if (!authInstalled) {
    authInstalled = true;
    const previous = window.gm_authFailure;
    window.gm_authFailure = () => {
      authFailed = true;
      authListeners.forEach(listener => listener());
      previous?.();
    };
  }
  if (authFailed) return Promise.reject(new Error("Google Maps authorization failed"));
  if (window.google?.maps) return Promise.resolve();
  if (window.__taskroGoogleMaps) return window.__taskroGoogleMaps;
  window.__taskroGoogleMaps = new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    let settled = false;
    const cleanup = () => {
      window.clearTimeout(timeout);
      delete window.__taskroGoogleMapsReady;
      authListeners.delete(fail);
    };
    const fail = () => {
      if (settled) return;
      settled = true;
      cleanup();
      script.remove();
      delete window.__taskroGoogleMaps;
      reject(new Error("Google Maps failed to load. Check API access and browser key restrictions."));
    };
    const timeout = window.setTimeout(fail, 15000);
    authListeners.add(fail);
    window.__taskroGoogleMapsReady = () => {
      if (settled) return;
      if (!window.google?.maps) return fail();
      settled = true;
      cleanup();
      resolve();
    };
    script.async = true;
    script.onerror = fail;
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(GOOGLE_MAPS_WEB_KEY)}&loading=async&callback=__taskroGoogleMapsReady&v=weekly`;
    document.head.appendChild(script);
  });
  return window.__taskroGoogleMaps;
}

function zeroResults(error: unknown) {
  return error === "ZERO_RESULTS" || (typeof error === "object" && error !== null && "code" in error && error.code === "ZERO_RESULTS");
}

async function geocode(request: Record<string, unknown>): Promise<any> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      (async () => {
        const { Geocoder } = await window.google.maps.importLibrary("geocoding");
        return new Geocoder().geocode(request);
      })(),
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("Address lookup timed out")), 12000); }),
    ]);
  } finally { if (timer) clearTimeout(timer); }
}

export async function searchGooglePlaces(query: string): Promise<PlaceSuggestion[]> {
  if (query.trim().length < 3 || query.trim().length > 200) return [];
  await loadGoogleMaps();
  const { AutocompleteSuggestion, AutocompleteSessionToken } = await window.google.maps.importLibrary("places");
  const { suggestions } = await AutocompleteSuggestion.fetchAutocompleteSuggestions({
    input: query.trim(), includedRegionCodes: ["in"],
    locationBias: { center: { lat: 11.0168, lng: 76.9558 }, radius: 30000 },
    sessionToken: new AutocompleteSessionToken(),
  });
  const places = await Promise.all((suggestions ?? []).slice(0, 5).map(async (suggestion: any) => {
    if (!suggestion.placePrediction) return null;
    const place = suggestion.placePrediction.toPlace();
    await place.fetchFields({ fields: ["id", "displayName", "formattedAddress", "location"] });
    const latitude = place.location?.lat(), longitude = place.location?.lng();
    if (!isValidCoordinates(latitude, longitude) || !place.formattedAddress || !place.id) return null;
    return { id: place.id, label: place.displayName || place.formattedAddress,
      address: place.formattedAddress, latitude, longitude };
  }));
  return places.filter((place): place is PlaceSuggestion => place !== null);
}

// Keep the user's exact pin; a reverse-geocode result may describe a nearby building.
export async function reverseGeocodeGoogle(latitude: number, longitude: number): Promise<string | null> {
  if (!isValidCoordinates(latitude, longitude)) throw new Error("Invalid location coordinates");
  await loadGoogleMaps();
  try {
    const { results } = await geocode({ location: { lat: latitude, lng: longitude } });
    return results?.[0]?.formatted_address || null;
  } catch (error) {
    if (zeroResults(error)) return null;
    throw error;
  }
}

export async function fetchGoogleDrivingRoute(points: MapPoint[]): Promise<RouteSummary | null> {
  if (!googleWebSelected || points.length < 2 || points.length > 25 || points.some(point => !isValidCoordinates(point.latitude, point.longitude))) return null;
  await loadGoogleMaps();
  const { Route } = await window.google.maps.importLibrary("routes");
  const coordinates = points.map(point => ({ lat: point.latitude, lng: point.longitude }));
  const result = await Route.computeRoutes({
    origin: { location: coordinates[0] }, destination: { location: coordinates[coordinates.length - 1] },
    intermediates: coordinates.slice(1, -1).map(location => ({ location })),
    travelMode: "DRIVING",
    fields: ["path", "distanceMeters", "durationMillis"],
  });
  const route = result.routes?.[0];
  if (!route?.path?.length) return null;
  return {
    coordinates: route.path.map((point: { lat: number; lng: number }) => [point.lng, point.lat] as [number, number]),
    distanceKm: Math.round((route.distanceMeters ?? 0) / 100) / 10,
    durationMin: Math.max(1, Math.round((route.durationMillis ?? 0) / 60000)),
  };
}

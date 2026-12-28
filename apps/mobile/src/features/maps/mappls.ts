import type { MapPoint, PlaceSuggestion, RouteSummary } from "./types";

export const MAPPLS_KEY = process.env.EXPO_PUBLIC_MAPPLS_API_KEY ?? "";
export const COIMBATORE = { latitude: 11.0168, longitude: 76.9558 } as const;

export function mapplsDirectionsUrl(points: Pick<MapPoint, "latitude" | "longitude">[]): string {
  if (points.length < 2 || points.some(point => !Number.isFinite(point.latitude) || !Number.isFinite(point.longitude)
    || Math.abs(point.latitude) > 90 || Math.abs(point.longitude) > 180)) {
    throw new Error("A current location and valid task stops are required for directions.");
  }
  const url = new URL("https://mappls.com/direction");
  url.searchParams.set("places", points.map(point => `${point.latitude},${point.longitude}`).join(";"));
  return url.toString();
}

export async function searchPlaces(query: string): Promise<PlaceSuggestion[]> {
  if (!MAPPLS_KEY || query.trim().length < 3) return [];
  const url = new URL("https://search.mappls.com/search/places/autosuggest/json");
  url.searchParams.set("query", query.trim());
  url.searchParams.set("access_token", MAPPLS_KEY);
  url.searchParams.set("region", "ind");
  url.searchParams.set("location", `${COIMBATORE.latitude},${COIMBATORE.longitude}`);
  const response = await fetch(url.toString());
  if (!response.ok) throw new Error("Location search is temporarily unavailable");
  const data = await response.json() as { suggestedLocations?: Record<string, unknown>[] };
  return (data.suggestedLocations ?? []).slice(0, 5).map((item, index) => ({
    id: String(item.eLoc ?? item.placeId ?? index),
    label: String(item.placeName ?? item.placeAddress ?? "Suggested place"),
    address: String(item.placeAddress ?? ""),
    latitude: typeof item.latitude === "number" ? item.latitude : undefined,
    longitude: typeof item.longitude === "number" ? item.longitude : undefined,
  }));
}

export async function fetchDrivingRoute(points: MapPoint[]): Promise<RouteSummary | null> {
  if (!MAPPLS_KEY || points.length < 2) return null;
  const coordinates = points.map(point => `${point.longitude},${point.latitude}`).join(";");
  const url = new URL(`https://route.mappls.com/route/direction/route_adv/driving/${coordinates}`);
  url.searchParams.set("access_token", MAPPLS_KEY);
  url.searchParams.set("geometries", "geojson");
  url.searchParams.set("overview", "full");
  url.searchParams.set("steps", "true");
  url.searchParams.set("region", "ind");
  const response = await fetch(url.toString());
  if (!response.ok) return null;
  const data = await response.json() as { routes?: { distance?: number; duration?: number; geometry?: { coordinates?: [number, number][] } }[] };
  const route = data.routes?.[0];
  if (!route?.geometry?.coordinates) return null;
  return {
    coordinates: route.geometry.coordinates,
    distanceKm: Math.round(((route.distance ?? 0) / 1000) * 10) / 10,
    durationMin: Math.max(1, Math.round((route.duration ?? 0) / 60)),
  };
}

export function isValidCoordinates(latitude: unknown, longitude: unknown): boolean {
  return typeof latitude === "number" && Number.isFinite(latitude) && Math.abs(latitude) <= 90
    && typeof longitude === "number" && Number.isFinite(longitude) && Math.abs(longitude) <= 180;
}

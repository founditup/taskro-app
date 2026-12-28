import type { MapPoint, PlaceSuggestion, RouteSummary } from "./types";

export const MAPBOX_TOKEN = process.env.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN ?? "";

export async function searchMapboxPlaces(query: string): Promise<PlaceSuggestion[]> {
  if (!MAPBOX_TOKEN || query.trim().length < 3) return [];
  const url = new URL("https://api.mapbox.com/search/geocode/v6/forward");
  url.searchParams.set("q", query.trim());
  url.searchParams.set("access_token", MAPBOX_TOKEN);
  url.searchParams.set("country", "in");
  url.searchParams.set("autocomplete", "true");
  url.searchParams.set("limit", "5");
  const response = await fetch(url.toString());
  if (!response.ok) throw new Error("Location search is temporarily unavailable");
  const data = await response.json() as { features?: { id: string; geometry?: { coordinates?: [number, number] }; properties?: { name?: string; full_address?: string; place_formatted?: string } }[] };
  return (data.features ?? []).flatMap(feature => {
    const coordinate = feature.geometry?.coordinates;
    if (!coordinate || !Number.isFinite(coordinate[0]) || !Number.isFinite(coordinate[1])) return [];
    return [{ id: feature.id, label: feature.properties?.name ?? "Place", address: feature.properties?.full_address ?? feature.properties?.place_formatted ?? "", longitude: coordinate[0], latitude: coordinate[1] }];
  });
}

export async function fetchMapboxDrivingRoute(points: MapPoint[]): Promise<RouteSummary | null> {
  if (!MAPBOX_TOKEN || points.length < 2 || points.length > 25) return null;
  const coordinates = points.map(point => `${point.longitude},${point.latitude}`).join(";");
  const url = new URL(`https://api.mapbox.com/directions/v5/mapbox/driving/${coordinates}`);
  url.searchParams.set("access_token", MAPBOX_TOKEN);
  url.searchParams.set("geometries", "geojson");
  url.searchParams.set("overview", "full");
  const response = await fetch(url.toString());
  if (!response.ok) return null;
  const data = await response.json() as { routes?: { distance: number; duration: number; geometry?: { coordinates?: [number, number][] } }[] };
  const route = data.routes?.[0];
  if (!route?.geometry?.coordinates) return null;
  return { coordinates: route.geometry.coordinates, distanceKm: Math.round(route.distance / 100) / 10, durationMin: Math.max(1, Math.round(route.duration / 60)) };
}

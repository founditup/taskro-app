import { Platform } from "react-native";
import { isValidCoordinates, reverseGeocodeGoogle } from "./google";
import type { PlaceSuggestion } from "./types";

const endpoint = "https://taskro-admin.vercel.app/api/places";
export async function searchGoogleAddresses(query: string): Promise<PlaceSuggestion[]> {
  if (query.trim().length < 3 || query.trim().length > 200) return [];
  const url = new URL(endpoint);
  url.searchParams.set("q", query.trim()); url.searchParams.set("mode", "autocomplete");
  const response = await fetch(url.toString(), { signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error("Google address search is unavailable. Please retry.");
  const data = await response.json();
  if (!Array.isArray(data.places)) throw new Error("Invalid Google search response");
  return data.places.filter((place: PlaceSuggestion) => typeof place.id === "string" && typeof place.label === "string" && typeof place.address === "string");
}

export async function resolveGoogleAddress(place: PlaceSuggestion): Promise<PlaceSuggestion> {
  if (isValidCoordinates(place.latitude, place.longitude)) return place;
  const url = new URL(endpoint); url.searchParams.set("place_id", place.id);
  const response = await fetch(url.toString(), { signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error("This place could not be located. Choose another suggestion or retry.");
  const data = await response.json();
  if (!data.place || data.place.id !== place.id || !isValidCoordinates(data.place.latitude, data.place.longitude) || typeof data.place.address !== "string") throw new Error("This place has no valid map location.");
  return data.place;
}

export async function reverseGoogleAddress(latitude: number, longitude: number): Promise<string | null> {
  if (Platform.OS !== "web") return null;
  return reverseGeocodeGoogle(latitude, longitude);
}

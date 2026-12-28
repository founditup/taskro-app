export type MapPoint = {
  id: string;
  latitude: number;
  longitude: number;
  label: string;
  googleMapsUrl?: string;
  googleMapsEmbedUrl?: string;
  kind?: "hero" | "pickup" | "dropoff" | "task";
};

export type RouteSummary = {
  coordinates: [number, number][];
  distanceKm: number;
  durationMin: number;
};

export type PlaceSuggestion = {
  id: string;
  label: string;
  address: string;
  latitude?: number | undefined;
  longitude?: number | undefined;
};

export type MapplsMapProps = {
  googleMapsUrl?: string;
  googleMapsEmbedUrl?: string;
  points: MapPoint[];
  route?: [number, number][] | undefined;
  height?: number;
  interactive?: boolean;
  showTraffic?: boolean;
  onPick?: ((latitude: number, longitude: number) => void) | undefined;
};

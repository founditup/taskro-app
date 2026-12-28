export type MapCoordinate = readonly [lng: number, lat: number];
export interface MapPoint { id: string; lat: number; lng: number; label?: string }
export interface MapPick { lat: number; lng: number }
export const DEFAULT_CENTER: MapCoordinate = [76.9558, 11.0168];
export const DEFAULT_STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';
export function isValidCoordinate(value: readonly number[]): value is MapCoordinate {
  return value.length === 2 && Number.isFinite(value[0]) && Number.isFinite(value[1]) &&
    Math.abs(value[0]!) <= 180 && Math.abs(value[1]!) <= 90;
}
export function validPoints(points: readonly MapPoint[]): MapPoint[] {
  const ids = new Set<string>();
  return points.filter(point => {
    if (!isValidCoordinate([point.lng, point.lat]) || ids.has(point.id)) return false;
    ids.add(point.id);
    return true;
  });
}
export function normalizePick(lng: number, lat: number): MapPick | null {
  if (!Number.isFinite(lng) || !Number.isFinite(lat) || Math.abs(lat) > 90) return null;
  // World copies may report longitude outside [-180, 180]. Preserve precision in-range.
  return { lng: lng >= -180 && lng <= 180 ? lng : ((lng + 180) % 360 + 360) % 360 - 180, lat };
}

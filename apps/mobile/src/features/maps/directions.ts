import type { MapPoint } from './types';
import { isValidCoordinates } from './mappls';
/** Opens an external navigation app without using a metered Maps API. */
export function externalDirectionsUrl(points: Pick<MapPoint, 'latitude' | 'longitude'>[], useDeviceOrigin = false) {
  if (points.length < (useDeviceOrigin ? 1 : 2) || points.some(p => !isValidCoordinates(p.latitude, p.longitude))) throw new Error('Valid start and destination coordinates are required.');
  const url = new URL('https://www.google.com/maps/dir/');
  url.searchParams.set('api', '1');
  if (!useDeviceOrigin) url.searchParams.set('origin', `${points[0]!.latitude},${points[0]!.longitude}`);
  const last = points[points.length - 1]!;
  url.searchParams.set('destination', `${last.latitude},${last.longitude}`);
  const waypoints = points.slice(useDeviceOrigin ? 0 : 1, -1);
  if (waypoints.length) url.searchParams.set('waypoints', waypoints.map(p => `${p.latitude},${p.longitude}`).join('|'));
  return url.toString();
}

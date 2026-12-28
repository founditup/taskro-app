type Point = { latitude: number; longitude: number };
export type StopPoint = Point & { sequence_no: number };
type ClaimableTask = {
  status: string;
  assigned_hero_id: string | null;
  expires_at: string | null;
  task_stops: StopPoint[];
  available_coordinates?: StopPoint[];
};

export function availableCoordinatesForTask(rows: unknown, taskId: string): StopPoint[] {
  if (!Array.isArray(rows)) return [];
  return rows.flatMap(row => {
    if (!row || typeof row !== 'object' || !('task_id' in row) || row.task_id !== taskId) return [];
    if (!('sequence_no' in row) || !('latitude' in row) || !('longitude' in row) || row.sequence_no == null || row.latitude == null || row.longitude == null) return [];
    const sequence_no = Number(row.sequence_no);
    const latitude = Number(row.latitude);
    const longitude = Number(row.longitude);
    if (!Number.isInteger(sequence_no) || sequence_no < 0 || !Number.isFinite(latitude) || Math.abs(latitude) > 90 || !Number.isFinite(longitude) || Math.abs(longitude) > 180) return [];
    return [{ sequence_no, latitude, longitude }];
  });
}

export function coordinatesForTask(task: ClaimableTask): StopPoint[] {
  return task.assigned_hero_id ? task.task_stops : task.available_coordinates ?? [];
}

export function claimability(task: ClaimableTask, now = Date.now()): string | null {
  if (!['requested', 'finding_hero'].includes(task.status) || task.assigned_hero_id) return 'This request is no longer available.';
  if (task.expires_at && Date.parse(task.expires_at) <= now) return 'This request has expired.';
  if (!coordinatesForTask(task).length) return 'Task coordinates are unavailable. This request cannot be claimed yet.';
  return null;
}

export function distanceKm(a: Point, b: Point) {
  const rad = Math.PI / 180;
  const dLat = (Number(b.latitude) - a.latitude) * rad;
  const dLon = (Number(b.longitude) - a.longitude) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.latitude * rad) * Math.cos(Number(b.latitude) * rad) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
}

export function withinWorkDistance(task: ClaimableTask, position: Point, preferences: { service_radius_m: number; max_task_distance_m: number | null }) {
  const stops = [...coordinatesForTask(task)].sort((a, b) => a.sequence_no - b.sequence_no);
  if (!stops.length) return false;
  const firstDistance = distanceKm(position, stops[0]!) * 1000;
  const routeDistance = stops.slice(1).reduce((total, stop, index) => total + distanceKm(stops[index]!, stop) * 1000, 0);
  return firstDistance <= preferences.service_radius_m && (preferences.max_task_distance_m === null || routeDistance <= preferences.max_task_distance_m);
}

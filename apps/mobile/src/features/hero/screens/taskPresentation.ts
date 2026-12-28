/** Human-readable durations without inventing a duration for older requests. */
export function taskDuration(minutes: number | null | undefined): string {
  if (minutes == null || !Number.isFinite(minutes) || minutes <= 0) return 'Not provided';
  if (minutes >= 1440 && minutes % 1440 === 0) return `${minutes / 1440} ${minutes === 1440 ? 'day' : 'days'}`;
  if (minutes >= 60) {
    const hours = Math.floor(minutes / 60);
    const remainder = minutes % 60;
    return `${hours} ${hours === 1 ? 'hour' : 'hours'}${remainder ? ` ${remainder} min` : ''}`;
  }
  return `${minutes} min`;
}

export function taskSchedule(scheduledFor: unknown): string {
  if (typeof scheduledFor !== 'string' || !scheduledFor) return 'As soon as possible';
  const date = new Date(scheduledFor);
  if (!Number.isFinite(date.getTime())) return 'Schedule unavailable';
  return `${date.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })} IST`;
}

/** Structured booking metadata must never appear as raw customer instructions. */
export function taskInstructions(value: string | null | undefined): string {
  if (!value?.trim()) return '';
  try {
    const decoded: unknown = JSON.parse(value);
    if (decoded && typeof decoded === 'object') {
      const text = (decoded as Record<string, unknown>).instructions;
      return typeof text === 'string' ? text.trim() : '';
    }
    return typeof decoded === 'string' ? decoded : '';
  } catch {
    // Hide damaged JSON rather than exposing a partial metadata payload.
    return /^[\s]*[\[{]/.test(value) ? '' : value.trim();
  }
}

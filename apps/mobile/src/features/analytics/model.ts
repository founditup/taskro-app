export type AnalyticsPeriod = 7 | 30 | 90;
export type AnalyticsRole = 'hero' | 'customer';
export type AnalyticsTask = {
  id: string;
  created_at: string;
  status: string;
  expires_at: string | null;
  categories: { name: Record<string, string> } | null;
};

const DAY = 86400000;
const INDIA_OFFSET = 330 * 60000;
const completed = new Set(['completed', 'payment_released', 'rated']);
const closed = new Set(['cancelled', 'expired', 'failed', 'refunded']);
const attention = new Set(['disputed', 'refund_pending']);
const excluded = new Set(['draft', 'payment_pending']);

export function indiaDayStart(now: Date) {
  return new Date(`${new Date(now.getTime() + INDIA_OFFSET).toISOString().slice(0, 10)}T00:00:00+05:30`);
}

export function analyticsWindow(days: number, now: Date) {
  const end = new Date(indiaDayStart(now).getTime() + DAY);
  return { start: new Date(end.getTime() - days * DAY), end };
}

export function taskOutcome(task: AnalyticsTask, now: Date) {
  if (completed.has(task.status)) return 'completed';
  if (closed.has(task.status)) return 'closed';
  if (attention.has(task.status)) return 'attention';
  if (['requested', 'finding_hero'].includes(task.status) && task.expires_at
    && new Date(task.expires_at).getTime() <= now.getTime()) return 'closed';
  return 'active';
}

export function summarizeTasks(tasks: AnalyticsTask[], days: AnalyticsPeriod, now: Date) {
  const { start, end } = analyticsWindow(days, now);
  const previousStart = start.getTime() - days * DAY;
  const relevant = tasks.filter(task => !excluded.has(task.status));
  const current = relevant.filter(task => {
    const date = new Date(task.created_at).getTime();
    return date >= start.getTime() && date < end.getTime();
  });
  const previous = relevant.filter(task => {
    const date = new Date(task.created_at).getTime();
    return date >= previousStart && date < start.getTime();
  }).length;
  const counts = { completed: 0, active: 0, closed: 0, attention: 0 };
  const categories = new Map<string, number>();
  const bucketDays = days === 7 ? 1 : 7;
  const buckets = Array.from({ length: Math.ceil(days / bucketDays) }, (_, index) => {
    const from = new Date(start.getTime() + index * bucketDays * DAY);
    const to = new Date(Math.min(from.getTime() + bucketDays * DAY, end.getTime()));
    return {
      key: from.toISOString(), from, to, count: 0, completed: 0,
      label: from.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', ...(days === 7 ? { weekday: 'short' } : days === 90 ? { day: 'numeric' } : { day: 'numeric', month: 'short' }) }),
    };
  });
  for (const task of current) {
    const outcome = taskOutcome(task, now);
    counts[outcome]++;
    const name = task.categories?.name?.en || task.categories?.name?.ta || 'Other services';
    categories.set(name, (categories.get(name) ?? 0) + 1);
    const index = Math.floor((new Date(task.created_at).getTime() - start.getTime()) / (bucketDays * DAY));
    const bucket = buckets[index];
    if (bucket) { bucket.count++; if (outcome === 'completed') bucket.completed++; }
  }
  const resolved = counts.completed + counts.closed;
  const ranked = [...categories].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  const services = ranked.slice(0, 4);
  if (ranked.length > 4) {
    const count = ranked.slice(4).reduce((sum, item) => sum + item.count, 0);
    const other = services.find(service => service.name === 'Other services');
    if (other) other.count += count;
    else services.push({ name: 'Other services', count });
  }
  return {
    start, end, total: current.length, previous, change: current.length - previous, ...counts,
    completionRate: resolved ? Math.round(counts.completed / resolved * 100) : null,
    today: current.filter(task => new Date(task.created_at).getTime() >= indiaDayStart(now).getTime()).length,
    buckets, services,
  };
}

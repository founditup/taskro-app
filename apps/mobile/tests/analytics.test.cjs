const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

function moduleFrom(path, imports = {}) {
  const source = fs.readFileSync(require.resolve(path), 'utf8');
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const exports = {};
  vm.runInNewContext(compiled, { exports, Date, require: name => {
    if (!(name in imports)) throw new Error(`Unexpected import: ${name}`);
    return imports[name];
  } });
  return exports;
}
const model = moduleFrom('../src/features/analytics/model.ts');
const now = new Date('2026-10-22T12:00:00Z');
const task = (id, status, date = '2026-10-22T06:00:00Z', extra = {}) => ({ id, status, created_at: date, expires_at: null, categories: { name: { en: 'Home help' } }, ...extra });

test('calendar boundaries follow IST even before UTC midnight', () => {
  assert.equal(model.indiaDayStart(new Date('2026-10-21T20:00:00Z')).toISOString(), '2026-10-21T18:30:00.000Z');
  const range = model.analyticsWindow(7, now);
  assert.equal(range.start.toISOString(), '2026-10-15T18:30:00.000Z');
  assert.equal(range.end.toISOString(), '2026-10-22T18:30:00.000Z');
});

test('completed work stays in history; drafts, expired requests and disputes have distinct outcomes', () => {
  const result = model.summarizeTasks([
    task('1', 'completed', '2026-10-20T08:00:00Z'), task('2', 'rated', '2026-10-21T08:00:00Z'),
    task('3', 'requested', '2026-10-21T08:00:00Z', { expires_at: '2026-10-21T09:00:00Z' }),
    task('4', 'accepted'), task('5', 'disputed'), task('6', 'cancelled'),
    task('7', 'draft'), task('8', 'payment_pending'), task('9', 'completed', '2026-10-10T08:00:00Z'),
  ], 7, now);
  assert.equal(result.total, 6);
  assert.equal(result.completed, 2);
  assert.equal(result.active, 1);
  assert.equal(result.closed, 2);
  assert.equal(result.attention, 1);
  assert.equal(result.today, 3);
  assert.equal(result.previous, 1);
  assert.equal(result.completionRate, 50);
  assert.equal(result.buckets.reduce((sum, bucket) => sum + bucket.count, 0), 6);
});

test('range boundaries neither double count the previous period nor include tomorrow', () => {
  const { start, end } = model.analyticsWindow(7, now);
  const result = model.summarizeTasks([
    task('before', 'completed', new Date(start.getTime() - 1).toISOString()),
    task('start', 'completed', start.toISOString()), task('tomorrow', 'completed', end.toISOString()),
  ], 7, now);
  assert.equal(result.total, 1);
  assert.equal(result.previous, 1);
  assert.equal(result.change, 0);
});

test('90-day weekly buckets and the service mix account for every task including the partial week', () => {
  const { start } = model.analyticsWindow(90, now);
  const tasks = Array.from({ length: 90 }, (_, index) => task(String(index), 'payment_released', new Date(start.getTime() + index * 86400000).toISOString(), { categories: { name: { en: `Service ${index % 7}` } } }));
  const result = model.summarizeTasks(tasks, 90, now);
  assert.equal(result.buckets.length, 13);
  assert.equal(result.buckets.reduce((sum, bucket) => sum + bucket.count, 0), 90);
  assert.equal(result.services.reduce((sum, service) => sum + service.count, 0), 90);
  assert.equal(result.services.length, 5);
  assert.equal(result.completionRate, 100);
});

test('empty and unfinished histories do not invent a completion rate', () => {
  assert.equal(model.summarizeTasks([], 7, now).completionRate, null);
  assert.equal(model.summarizeTasks([task('1', 'accepted')], 7, now).completionRate, null);
});

function fakeClient(role, failSecondPage = false) {
  const filters = [];
  let taskQueries = 0;
  return {
    filters,
    get taskQueries() { return taskQueries; },
    auth: { getUser: async () => ({ data: { user: { id: 'signed-in-user' } }, error: null }) },
    from(table) {
      if (table === 'profiles') return { select() { return this; }, eq() { return this; }, single: async () => ({ data: { role }, error: null }) };
      assert.equal(table, 'tasks'); taskQueries++;
      const query = {
        select() { return this; }, eq(column, value) { filters.push([column, value]); return this; },
        gte() { return this; }, lt() { return this; }, order() { return this; },
        async range(from) {
          if (from === 500 && failSecondPage) return { data: null, error: { message: 'Temporary read failure' } };
          return { data: Array.from({ length: from === 0 ? 500 : 1 }, (_, index) => task(String(from + index), 'completed')), error: null };
        },
      };
      return query;
    },
  };
}

for (const role of ['customer', 'hero']) test(`${role} analytics stays scoped to the signed-in owner and reads beyond the first page`, async () => {
  const client = fakeClient(role);
  const loader = moduleFrom('../src/features/analytics/data.ts', { '../../lib/supabase': { requireSupabase: () => client }, './model': model });
  const result = await loader.loadTaskAnalytics(role);
  assert.equal(result.tasks.length, 501);
  assert.equal(client.taskQueries, 2);
  assert.deepEqual(client.filters, [[role === 'hero' ? 'assigned_hero_id' : 'customer_id', 'signed-in-user'], [role === 'hero' ? 'assigned_hero_id' : 'customer_id', 'signed-in-user']]);
});

test('role mismatch is rejected before reading analytics', async () => {
  const client = fakeClient('customer');
  const loader = moduleFrom('../src/features/analytics/data.ts', { '../../lib/supabase': { requireSupabase: () => client }, './model': model });
  await assert.rejects(() => loader.loadTaskAnalytics('hero'), /TaskHero account/);
  assert.equal(client.taskQueries, 0);
});

test('a failed later page is reported instead of showing incomplete totals', async () => {
  const client = fakeClient('hero', true);
  const loader = moduleFrom('../src/features/analytics/data.ts', { '../../lib/supabase': { requireSupabase: () => client }, './model': model });
  await assert.rejects(() => loader.loadTaskAnalytics('hero'), /Temporary read failure/);
});

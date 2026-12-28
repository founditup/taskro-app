const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');
const ts = require('typescript');
const code = ts.transpileModule(fs.readFileSync(require.resolve('./openServices.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
function load(fetch) {
  let now = 10000;
  let timeout;
  const exports = {};
  vm.runInNewContext(code, { exports, fetch, URL, URLSearchParams, AbortController, Date: { now: () => now }, setTimeout: fn => { timeout = fn; return 1; }, clearTimeout() {} });
  return { ...exports, advance: ms => { now += ms; }, expire: () => timeout() };
}
const plain = value => JSON.parse(JSON.stringify(value));
const points = [{ longitude: 76.95, latitude: 11.01 }, { longitude: 77, latitude: 11.02 }];
const options = { endpoint: 'https://routing.example/base/' };
const route = { code: 'Ok', routes: [{ distance: 1234, duration: 90, geometry: { type: 'LineString', coordinates: [[76.95, 11.01], [77, 11.02]] } }] };
const feature = (coordinates = ['76.95', '11.01'], extra = {}) => ({ geometry: { type: 'Point', coordinates }, properties: { name: 'RS Puram', city: 'Coimbatore', countrycode: 'IN', osm_type: 'N', osm_id: 1, ...extra } });
const ok = data => ({ ok: true, json: async () => data });

test('Photon uses documented bias/filter and filters bad coordinates/countries, coalesces and clones cache', async () => {
  let calls = 0;
  let resolve;
  const api = load(async url => {
    calls++;
    const u = new URL(url);
    assert.equal(u.origin, 'https://photon.komoot.io');
    for (const [key, value] of Object.entries({ q: 'RS Puram', countrycode: 'IN', lon: '76.9558', lat: '11.0168', limit: '5' })) assert.equal(u.searchParams.get(key), value);
    await new Promise(r => { resolve = r; });
    return ok({ features: [feature(), feature(), feature(['', 11]), feature([181, 11]), feature([77, 91]), feature([77, 11], { countrycode: 'DE' })] });
  });
  const first = api.searchOpenPlaces('  RS   Puram ');
  const second = api.searchOpenPlaces('RS Puram');
  resolve();
  const [a, b] = await Promise.all([first, second]);
  assert.equal(calls, 1);
  assert.equal(a.length, 1);
  assert.equal(a[0].longitude, 76.95);
  assert.equal(a[0].latitude, 11.01);
  a[0].label = 'mutated';
  assert.equal(b[0].label, 'RS Puram');
  assert.equal((await api.searchOpenPlaces('RS Puram'))[0].label, 'RS Puram');
  assert.equal(calls, 1);
});

test('invalid input/config never starts a request; numeric string inputs normalize', async () => {
  let calls = 0;
  const api = load(async () => { calls++; return ok(route); });
  for (const q of ['', 'ab', null, 'x'.repeat(201)]) assert.equal((await api.searchOpenPlaces(q)).length, 0);
  for (const p of [[], [points[0]], null, Array(26).fill(points[0]), [null, points[1]], [{ latitude: ' ', longitude: 77 }, points[1]], [{ latitude: Infinity, longitude: 77 }, points[1]], [{ latitude: 91, longitude: 77 }, points[1]]]) assert.equal(await api.fetchOpenRoute(p, options), null);
  for (const endpoint of [undefined, '', 'http://routing.example', 'https://u:p@routing.example', 'https://routing.example?key=x']) assert.equal(await api.fetchOpenRoute(points, { endpoint }), null);
  assert.equal(calls, 0);
  assert.equal((await api.fetchOpenRoute([{ longitude: '76.95', latitude: '11.01' }, points[1]], options)).distanceKm, 1.234);
});

test('OSRM path order, units, configured prefix, route coalescing and expiry', async () => {
  let calls = 0;
  const api = load(async url => {
    calls++;
    const u = new URL(url);
    assert.equal(u.pathname, '/base/route/v1/driving/76.95,11.01;77,11.02');
    assert.equal(u.searchParams.get('geometries'), 'geojson');
    return ok(route);
  });
  const [a, b] = await Promise.all([api.fetchOpenRoute(points, options), api.fetchOpenRoute(points, options)]);
  assert.equal(calls, 1);
  assert.deepEqual(plain(a), { coordinates: [[76.95, 11.01], [77, 11.02]], distanceKm: 1.234, durationMin: 1.5 });
  a.coordinates[0][0] = 0;
  assert.equal(b.coordinates[0][0], 76.95);
  api.advance(300001);
  await api.fetchOpenRoute(points, options);
  assert.equal(calls, 2);
});

test('no route, invalid geometry, missing/negative metrics never fabricate summaries', async () => {
  const variants = [{ code: 'NoRoute' }, { code: 'Ok', routes: [] }];
  for (const change of [{ distance: undefined }, { duration: -1 }, { distance: 'NaN' }, { geometry: { type: 'Polygon', coordinates: [[77, 11], [78, 12]] } }, { geometry: { type: 'LineString', coordinates: [[77, 11], [181, 12]] } }, { geometry: { type: 'LineString', coordinates: [[77, 11]] } }]) variants.push({ code: 'Ok', routes: [{ ...route.routes[0], ...change }] });
  for (const data of variants) assert.equal(await load(async () => ok(data)).fetchOpenRoute(points, options), null);
});

test('network/HTTP/JSON failures return empty/null, negative cache expires and retries', async () => {
  for (const fail of [async () => { throw Error('offline'); }, async () => ({ ok: false, status: 429 }), async () => ({ ok: true, json: async () => { throw Error('bad JSON'); } })]) {
    let calls = 0;
    const api = load(async (...args) => { calls++; return fail(...args); });
    assert.equal(await api.fetchOpenRoute(points, options), null);
    assert.equal(await api.fetchOpenRoute(points, options), null);
    assert.equal(calls, 1);
    api.advance(5001);
    assert.equal(await api.fetchOpenRoute(points, options), null);
    assert.equal(calls, 2);
    assert.equal((await api.searchOpenPlaces('Coimbatore')).length, 0);
  }
});

test('timeout aborts transport and settles even when fetch ignores abort', async () => {
  let signal;
  const api = load(async (_url, init) => { signal = init.signal; return new Promise(() => {}); });
  const result = api.fetchOpenRoute(points, options);
  api.expire();
  assert.equal(await result, null);
  assert.equal(signal.aborted, true);
});

test('distinct queries are rate limited without a stale request queue', async () => {
  let calls = 0;
  const api = load(async () => { calls++; return ok({ features: [feature()] }); });
  await api.searchOpenPlaces('first');
  assert.equal((await api.searchOpenPlaces('second')).length, 0);
  assert.equal(calls, 1);
  api.advance(1000);
  assert.equal((await api.searchOpenPlaces('second')).length, 1);
  assert.equal(calls, 2);
});

test('cache has a bounded entry count', async () => {
  let calls = 0;
  const api = load(async () => { calls++; return ok({ features: [] }); });
  for (let i = 0; i < 101; i++) { await api.searchOpenPlaces(`query${i}`); api.advance(1000); }
  await api.searchOpenPlaces('query0');
  assert.equal(calls, 102);
});

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const ts = require('typescript');

function loadMappls(fetch) {
  const source = fs.readFileSync(path.join(path.dirname(require.resolve('./mappls.test.cjs')), 'mappls.ts'), 'utf8');
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const exports = {};
  vm.runInNewContext(code, { exports, URL, fetch, process: { env: { EXPO_PUBLIC_MAPPLS_API_KEY: 'test-key' } } });
  return exports;
}

test('Mappls area search is biased to Coimbatore and keeps suggestions without coordinates unselected', async () => {
  let request;
  const mappls = loadMappls(async url => {
    request = new URL(url);
    return { ok: true, json: async () => ({ suggestedLocations: [{ eLoc: 'ABC123', placeName: 'RS Puram', placeAddress: 'Coimbatore, Tamil Nadu' }] }) };
  });
  const places = await mappls.searchPlaces('RS Puram');
  assert.equal(request.hostname, 'search.mappls.com');
  assert.equal(request.searchParams.get('location'), `${mappls.COIMBATORE.latitude},${mappls.COIMBATORE.longitude}`);
  assert.equal(places[0].id, 'ABC123');
  assert.equal(places[0].latitude, undefined);
  assert.equal(places[0].longitude, undefined);
});

test('Mappls search does not request short queries', async () => {
  const mappls = loadMappls(() => { throw new Error('unexpected fetch'); });
  assert.deepEqual(Array.from(await mappls.searchPlaces('RS')), []);
});

test('TaskHero Mappls directions preserve current GPS and ordered task stops', () => {
  const mappls = loadMappls(() => { throw new Error('unexpected fetch'); });
  const url = new URL(mappls.mapplsDirectionsUrl([
    { latitude: 11.02, longitude: 76.95 },
    { latitude: 11.03, longitude: 76.96 },
    { latitude: 11.04, longitude: 76.97 },
  ]));
  assert.equal(url.hostname, 'mappls.com');
  assert.equal(url.searchParams.get('places'), '11.02,76.95;11.03,76.96;11.04,76.97');
  assert.throws(() => mappls.mapplsDirectionsUrl([{ latitude: 11, longitude: 77 }]));
});

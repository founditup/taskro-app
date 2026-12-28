const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const ts = require('typescript');

function loadGoogle(env, window) {
  const source = fs.readFileSync(path.join(path.dirname(require.resolve('./google.test.cjs')), 'google.ts'), 'utf8');
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const exports = {};
  vm.runInNewContext(code, { exports, process: { env }, window, document: {}, setTimeout, clearTimeout });
  return exports;
}

test('Google is disabled unless both the provider flag and web key are present', async () => {
  for (const env of [{}, { EXPO_PUBLIC_MAP_PROVIDER: 'google' }, { EXPO_PUBLIC_GOOGLE_MAPS_WEB_API_KEY: 'key' }, { EXPO_PUBLIC_MAP_PROVIDER: 'google', EXPO_PUBLIC_GOOGLE_MAPS_WEB_API_KEY: '  ' }]) {
    const google = loadGoogle(env, undefined);
    assert.equal(google.googleWebSelected, false);
    await assert.rejects(google.searchGooglePlaces('Coimbatore'), /not configured/);
    assert.equal(await google.fetchGoogleDrivingRoute([{ latitude: 1, longitude: 2 }, { latitude: 3, longitude: 4 }]), null);
  }
});

test('Google geocoding maps results to selectable coordinates', async () => {
  const window = geocoderWindow(async () => ({ results: [{ place_id: 'place-1', formatted_address: 'RS Puram, Coimbatore', geometry: { location: { lat: () => 11.01, lng: () => 76.95 } } }] }));
  const google = loadGoogle({ EXPO_PUBLIC_MAP_PROVIDER: 'google', EXPO_PUBLIC_GOOGLE_MAPS_WEB_API_KEY: 'key' }, window);
  const places = await google.searchGooglePlaces('RS Puram');
  assert.equal(places[0].id, 'place-1');
  assert.equal(places[0].latitude, 11.01);
  assert.equal(places[0].longitude, 76.95);
});

test('Google route keeps longitude-latitude geometry and converts distance and duration', async () => {
  const window = { google: { maps: { importLibrary: async () => ({ Route: { computeRoutes: async request => {
    assert.deepEqual(Array.from(request.fields), ['path', 'distanceMeters', 'durationMillis']);
    assert.equal(request.origin.location.lat, 11);
    assert.equal(request.destination.location.lng, 77);
    return { routes: [{ path: [{ lat: 11, lng: 76 }, { lat: 12, lng: 77 }], distanceMeters: 2000, durationMillis: 300000 }] };
  } } }) } } };
  const google = loadGoogle({ EXPO_PUBLIC_MAP_PROVIDER: 'google', EXPO_PUBLIC_GOOGLE_MAPS_WEB_API_KEY: 'key' }, window);
  const route = await google.fetchGoogleDrivingRoute([{ latitude: 11, longitude: 76 }, { latitude: 12, longitude: 77 }]);
  assert.deepEqual(Array.from(route.coordinates[0]), [76, 11]);
  assert.equal(route.distanceKm, 2);
  assert.equal(route.durationMin, 5);
});

const enabled = { EXPO_PUBLIC_MAP_PROVIDER: 'google', EXPO_PUBLIC_GOOGLE_MAPS_WEB_API_KEY: 'test-key' };
function geocoderWindow(geocode) {
  return { google: { maps: { importLibrary: async () => ({
    Geocoder: class { geocode(request) { return geocode(request); } },
    AutocompleteSessionToken: class {},
    AutocompleteSuggestion: { async fetchAutocompleteSuggestions(request) {
      let response;
      try { response = await geocode(request); }
      catch (error) { if (error === 'ZERO_RESULTS' || error?.code === 'ZERO_RESULTS') return { suggestions: [] }; throw error; }
      return { suggestions: response.results.map((result, index) => ({ placePrediction: { toPlace: () => ({
        id: result.place_id || `place-${index}`, formattedAddress: result.formatted_address,
        location: result.geometry?.location, fetchFields: async () => {},
      }) } })) };
    } },
  }) } } };
}

test('coordinates accept zero and boundaries, rejecting non-numbers and out-of-range values', () => {
  const google = loadGoogle({}, undefined);
  for (const pair of [[0, 0], [-90, -180], [90, 180]]) assert.equal(google.isValidCoordinates(...pair), true);
  for (const pair of [[NaN, 1], [1, Infinity], [91, 1], [1, -181], ['11', 77], [undefined, 77]]) assert.equal(google.isValidCoordinates(...pair), false);
});

test('reverse lookup sends exact clicked coordinate and returns the address', async () => {
  const google = loadGoogle(enabled, geocoderWindow(async request => {
    assert.equal(request.location.lat, 11.1234567);
    assert.equal(request.location.lng, 76.7654321);
    assert.equal(request.address, undefined);
    return { results: [{ formatted_address: 'Entrance, Coimbatore', geometry: { location: { lat: () => 12, lng: () => 77 } } }] };
  }));
  assert.equal(await google.reverseGeocodeGoogle(11.1234567, 76.7654321), 'Entrance, Coimbatore');
  await assert.rejects(google.reverseGeocodeGoogle(91, 77), /Invalid location/);
});

test('zero results are empty matches; denial remains an error for the picker to display', async () => {
  for (const reason of ['ZERO_RESULTS', { code: 'ZERO_RESULTS' }]) {
    const google = loadGoogle(enabled, geocoderWindow(async () => { throw reason; }));
    assert.equal((await google.searchGooglePlaces('Unknown road')).length, 0);
    assert.equal(await google.reverseGeocodeGoogle(0, 0), null);
  }
  const google = loadGoogle(enabled, geocoderWindow(async () => { throw new Error('REQUEST_DENIED'); }));
  await assert.rejects(google.reverseGeocodeGoogle(0, 0), /REQUEST_DENIED/);
  await assert.rejects(google.searchGooglePlaces('Unknown road'), /REQUEST_DENIED/);
});

test('search discards malformed and out-of-range coordinates', async () => {
  const result = (lat, lng) => ({ formatted_address: 'Address', geometry: { location: { lat: () => lat, lng: () => lng } } });
  const google = loadGoogle(enabled, geocoderWindow(async () => ({ results: [result(91, 77), result(11, NaN), {}, result(0, 0)] })));
  const places = await google.searchGooglePlaces('Address');
  assert.equal(places.length, 1);
  assert.equal(places[0].latitude, 0);
  assert.equal(places[0].longitude, 0);
});

test('routes reject invalid waypoints before calling Google', async () => {
  const google = loadGoogle(enabled, geocoderWindow(() => { throw new Error('unexpected call'); }));
  assert.equal(await google.fetchGoogleDrivingRoute([{ latitude: 91, longitude: 77 }, { latitude: 11, longitude: 77 }]), null);
});

test('authorization failure notifies mounted maps and blocks subsequent requests', async () => {
  let previousCalls = 0;
  const window = geocoderWindow(async () => ({ results: [] }));
  window.gm_authFailure = () => previousCalls++;
  const google = loadGoogle(enabled, window);
  let failures = 0;
  const unsubscribe = google.onGoogleMapsAuthFailure(() => failures++);
  await google.loadGoogleMaps();
  window.gm_authFailure();
  assert.equal(failures, 1);
  assert.equal(previousCalls, 1);
  await assert.rejects(google.loadGoogleMaps(), /authorization failed/);
  unsubscribe();
  window.gm_authFailure();
  assert.equal(failures, 1);
});

test('browser-only Google is unavailable during server/native execution', async () => {
  const google = loadGoogle(enabled, undefined);
  await assert.rejects(google.loadGoogleMaps(), /not configured/);
});

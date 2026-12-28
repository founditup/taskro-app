const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
function load(name, imports, globals = {}) {
  const exports = {};
  const source = fs.readFileSync(require.resolve(name), 'utf8');
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, { exports, require: key => { if (!(key in imports)) throw new Error(key); return imports[key]; }, DOMException, ...globals });
  return exports;
}
test('direct ICE configuration has STUN discovery only and never relay credentials', () => {
  const api = load('../src/features/calls/directRtc.ts', { '../connections/mediaAccess': {} });
  for (const server of api.directRtcConfiguration().iceServers) {
    assert.equal(server.username, undefined); assert.equal(server.credential, undefined);
    for (const url of [].concat(server.urls)) assert.match(url, /^stun:/);
  }
});
test('media capture asks native permissions first and voice calls never request camera', async () => {
  const events = [];
  const api = load('../src/features/calls/directRtc.ts', { '../connections/mediaAccess': { requestNativeMedia: async video => events.push(['permission', video]) } }, { window: { isSecureContext: true }, navigator: { mediaDevices: { getUserMedia: async constraints => { events.push(['capture', constraints]); return 'stream'; } } } });
  assert.equal(await api.captureCallMedia(false), 'stream'); assert.equal(events[0][0], 'permission'); assert.equal(events[0][1], false); assert.equal(events[1][1].video, false);
});
test('older-device constraint fallback preserves video choice', async () => {
  const values = [];
  const api = load('../src/features/calls/directRtc.ts', { '../connections/mediaAccess': { requestNativeMedia: async () => {} } }, { window: { isSecureContext: true }, navigator: { mediaDevices: { getUserMedia: async constraints => { values.push(constraints); if (values.length === 1) throw new DOMException('unsupported constraint', 'OverconstrainedError'); return 'fallback'; } } } });
  assert.equal(await api.captureCallMedia(true), 'fallback'); assert.equal(values[1].video, true); assert.equal(values[1].audio, true);
});
test('Android requests camera for video and rejects missing manifest or OS grants', async () => {
  const requested = [];
  const android = load('../src/features/calls/nativePermissions.ts', { 'react-native': { Platform: { OS: 'android' }, PermissionsAndroid: { PERMISSIONS: { RECORD_AUDIO: 'mic', CAMERA: 'camera' }, RESULTS: { GRANTED: 'granted' }, requestMultiple: async values => { requested.push(...values); return { mic: 'granted', camera: 'denied' }; } } }, 'expo-audio': {}, 'expo-image-picker': {} });
  await android.requestCallingPermissions(false); assert.deepEqual(requested, ['mic']);
  await assert.rejects(android.requestCallingPermissions(true), /Android app settings/);
});
test('iOS microphone permission is required and voice calls do not request camera', async () => {
  let camera = 0;
  const ios = load('../src/features/calls/nativePermissions.ts', { 'react-native': { Platform: { OS: 'ios' } }, 'expo-audio': { AudioModule: { requestRecordingPermissionsAsync: async () => ({ granted: true }) } }, 'expo-image-picker': { requestCameraPermissionsAsync: async () => { camera++; return { granted: false }; } } });
  await ios.requestCallingPermissions(false); assert.equal(camera, 0);
  await assert.rejects(ios.requestCallingPermissions(true), /iOS Settings/); assert.equal(camera, 1);
});

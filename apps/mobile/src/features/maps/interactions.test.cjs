/* global __dirname */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const ts = require('typescript');
const vm = require('node:vm');

// Exercise SDK events and async picker races without a DOM or credentials.
function mount(file, name, props, modules, globals = {}) {
  const slots = [];
  let cursor = 0, effects = [], tree;
  const same = (a, b) => a && b && a.length === b.length && a.every((v, i) => Object.is(v, b[i]));
  const react = {
    useId: () => 'test-map',
    useState(initial) {
      const i = cursor++; slots[i] ??= { value: initial };
      return [slots[i].value, value => { slots[i].value = typeof value === 'function' ? value(slots[i].value) : value; }];
    },
    useRef(value) { const i = cursor++; return slots[i] ??= { current: value }; },
    useCallback(fn, deps) {
      const i = cursor++;
      if (!same(slots[i]?.deps, deps)) slots[i] = { value: fn, deps };
      return slots[i].value;
    },
    useMemo(fn, deps) {
      const i = cursor++;
      if (!same(slots[i]?.deps, deps)) slots[i] = { value: fn(), deps };
      return slots[i].value;
    },
    useEffect(fn, deps) {
      const i = cursor++;
      if (!same(slots[i]?.deps, deps)) effects.push(() => { slots[i]?.cleanup?.(); slots[i] = { deps, cleanup: fn() }; });
    },
  };
  const native = Object.fromEntries(['View', 'Text', 'Modal', 'Pressable', 'ScrollView', 'TextInput', 'ActivityIndicator'].map(n => [n, n]));
  native.Platform = { OS: 'web' };
  native.StyleSheet = { create: x => x, absoluteFill: {} };
  const exports = {};
  const code = ts.transpileModule(fs.readFileSync(path.join(__dirname, file), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  vm.runInNewContext(code, { exports, setTimeout, clearTimeout, ...globals, require(id) {
    if (id === 'react') return react;
    if (id === 'react/jsx-runtime') return require(id);
    if (id === 'react-native') return { ...native, ...modules[id] };
    if (id === '../customer/theme') return { colors: {}, radius: {} };
    if (id in modules) return modules[id];
    throw new Error(`Unmocked module ${id}`);
  } });
  const host = {
    render(next = props) { props = next; cursor = 0; effects = []; tree = exports[name](props); effects.forEach(run => run()); return tree; },
    async flush() { for (let i = 0; i < 6; i++) { await Promise.resolve(); host.render(); } },
    nodes() {
      const list = [];
      function walk(node) { if (!node || typeof node !== 'object') return; if (Array.isArray(node)) return node.forEach(walk); list.push(node); walk(node.props?.children); }
      walk(tree); return list;
    },
    find(type, predicate = () => true) { return host.nodes().find(node => node.type === type && predicate(node.props)); },
    unmount() { slots.forEach(slot => slot?.cleanup?.()); },
  };
  host.render(); return host;
}
const valid = (lat, lng) => typeof lat === 'number' && Number.isFinite(lat) && Math.abs(lat) <= 90 && typeof lng === 'number' && Number.isFinite(lng) && Math.abs(lng) <= 180;
const coordinate = (lat, lng) => ({ lat: () => lat, lng: () => lng });

test('Google click and drag preserve map/zoom across updates and clean listeners', async () => {
  const mapsCreated = [], markers = [], listeners = [];
  const eventTarget = target => {
    target.handlers = {};
    target.addListener = (name, fn) => {
      target.handlers[name] = fn;
      const listener = { removed: false, remove() { this.removed = true; delete target.handlers[name]; } };
      listeners.push(listener); return listener;
    };
  };
  const maps = {
    importLibrary: async () => ({}),
    Map: class { constructor(_, options) { this.zoom = options.zoom; eventTarget(this); mapsCreated.push(this); } setOptions() {} panTo() {} fitBounds() {} },
    Marker: class { constructor(options) { Object.assign(this, options); eventTarget(this); markers.push(this); } setMap(map) { this.map = map; } },
    event: { clearInstanceListeners() {} },
  };
  const picks = [];
  let props = { points: [{ id: 'pin', latitude: 11, longitude: 77, label: 'Entrance' }], onPick: (...pair) => picks.push(pair) };
  const host = mount('GoogleMap.web.tsx', 'GoogleMap', props, {
    './google': { isValidCoordinates: valid, loadGoogleMaps: async () => {}, onGoogleMapsAuthFailure: () => () => {} },
  }, { window: { google: { maps } }, document: { getElementById: () => ({}) } });
  await host.flush(); mapsCreated[0].zoom = 18;
  assert.equal(markers.at(-1).draggable, true);
  mapsCreated[0].handlers.click({ latLng: coordinate(12, 78) });
  markers.at(-1).handlers.dragend({ latLng: coordinate(13, 79) });
  mapsCreated[0].handlers.click({ latLng: coordinate(91, 78) });
  assert.deepEqual(picks, [[12, 78], [13, 79]]);
  props = { ...props, points: [{ id: 'new-pin', latitude: 13, longitude: 79, label: 'Resolved address' }] };
  host.render(props); await host.flush();
  assert.equal(mapsCreated.length, 1); assert.equal(mapsCreated[0].zoom, 18);
  assert.equal(markers.at(-1).position.lat, 13);
  host.render({ ...props, interactive: false });
  assert.equal(markers.at(-1).draggable, false);
  assert.equal(mapsCreated[0].handlers.click, undefined);
  host.unmount();
  assert.ok(listeners.every(listener => listener.removed));
  assert.ok(markers.every(marker => marker.map === null));
});

test('native renders the audience-specific HTTPS host and accepts validated picks only after readiness', () => {
  for (const [audience, origin] of [['customer','https://taskroapp-eta.vercel.app'], ['worker','https://taskro-taskheroes.vercel.app']]) {
    const picks = [];
    const host = mount('MapplsMap.native.tsx', 'MapplsMap', {points: [], onPick: (...args) => picks.push(args)}, {
      'expo-constants': { __esModule: true, default: { expoConfig: {extra: {taskroAudience: audience}} } },
      'react-native-webview': {__esModule: true, default: 'WebView'},
      './google': {isValidCoordinates: valid},
    });
    const view = host.find('WebView').props;
    const url = origin + '/map-host';
    assert.equal(view.source.uri, url);
    const send = (data, at = url) => view.onMessage({nativeEvent:{url:at, data:JSON.stringify(data)}});
    const pick = {type:'pick', latitude:0, longitude:77};
    send(pick); send({type:'ready'}); send(pick, 'https://example.com'); send({...pick, latitude:91}); send(pick);
    assert.deepEqual(picks, [[0,77]]);
    assert.equal(view.onShouldStartLoadWithRequest({url:'https://example.com',isTopFrame:true}),false);
    host.unmount();
  }
});

test('Mappls updates pins without rebuilding the map; click/drag and route order are correct', async () => {
  const maps = [], markers = [], routes = [], removed = [];
  const sdk = {
    Map: class {
      constructor() { this.handlers = {}; this.zoom = 13; maps.push(this); }
      on(name, fn) { this.handlers[name] = fn; }
      panTo() {}
      remove() { this.removed = true; }
    },
    Marker: class {
      constructor(options) { Object.assign(this, options); this.handlers = {}; markers.push(this); }
      addListener(name, fn) { this.handlers[name] = fn; }
      getPosition() { return { lat: 12, lng: 78 }; }
    },
    addGeoJson: class { constructor(options) { routes.push(options); } },
    remove({ layer }) { removed.push(layer); },
  };
  const sdkWindow = { mappls: sdk, setTimeout, clearTimeout };
  const picks = [];
  const props = { points: [{ id: 'pin', latitude: 11, longitude: 77, label: 'Pin' }], onPick: (...args) => picks.push(args), route: [[77, 11], [78, 12]] };
  const host = mount('LegacyMapplsMap.web.tsx', 'MapplsMap', props, {
    './mappls': { MAPPLS_KEY: 'test-key', COIMBATORE: { latitude: 11, longitude: 77 }, isValidCoordinates: valid },
  }, { window: sdkWindow });
  await host.flush(); maps[0].handlers.load(); await host.flush();
  maps[0].zoom = 18;
  maps[0].handlers.click({ lngLat: { lat: 0, lng: 0 } });
  maps[0].handlers.click({ lngLat: { lat: 91, lng: 77 } });
  markers.at(-1).handlers.dragend();
  assert.deepEqual(picks, [[0, 0], [12, 78]]);
  assert.equal(routes[0].cType, 1);
  host.render({ ...props, points: [{ id: 'updated', latitude: 12, longitude: 78, label: 'Updated' }] });
  await host.flush();
  assert.equal(maps.length, 1); assert.equal(maps[0].zoom, 18);
  assert.equal(markers.at(-1).position.lat, 12);
  assert.ok(removed.length >= 2);
  sdk.remove = () => { throw new Error('Layer already removed'); };
  assert.doesNotThrow(() => host.render({ ...props, points: [] }));
  delete sdkWindow.mappls;
  maps[0].remove = () => { throw new Error('Map already destroyed'); };
  assert.doesNotThrow(() => host.unmount());
});

test('Mappls SDK rejection is shared, visible and retried only on explicit action', async () => {
  const scripts = [];
  const window = { setTimeout, clearTimeout };
  const document = {
    createElement: () => ({ dataset: {}, remove() {} }), querySelector: () => null,
    head: { appendChild(script) { scripts.push(script); } },
  };
  const props = { points: [] };
  const modules = { './mappls': { MAPPLS_KEY: 'test-key', isValidCoordinates: valid } };
  const host = mount('LegacyMapplsMap.web.tsx', 'MapplsMap', props, modules, { window, document, Error });
  assert.equal(scripts.length, 1);
  const sdkUrl = new URL(scripts[0].src);
  assert.equal(sdkUrl.origin, 'https://sdk.mappls.com');
  assert.equal(sdkUrl.pathname, '/map/sdk/web');
  assert.equal(sdkUrl.searchParams.get('access_token'), 'test-key');
  assert.equal(sdkUrl.searchParams.get('v'), '3.0');
  scripts[0].onerror(); await host.flush();
  assert.ok(host.nodes().some(n => n.props?.children?.includes?.('DAILY_LIMIT_EXHAUSTED')));
  const second = mount('LegacyMapplsMap.web.tsx', 'MapplsMap', props, modules, { window, document, Error });
  await second.flush(); assert.equal(scripts.length, 1);
  host.find('Pressable', p => p.accessibilityLabel === 'Retry Mappls map').props.onPress();
  await host.flush(); assert.equal(scripts.length, 2);
  scripts[1].onerror(); await host.flush(); assert.equal(scripts.length, 2);
  host.unmount(); second.unmount();
});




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
    if (id === 'react-native') return native;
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


const googleLinks = {};
vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.resolve(__dirname, '../../../../../packages/maps/src/googleLinks.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, { exports: googleLinks, URL });
function field(location = {}, search = async () => [], resolve = async place => place) {
 const changes = [];
 const host = mount('LocationField.tsx', 'LocationField', {label:'Pickup',placeholder:'Search place',onChange:p=>changes.push(p)}, {
  '@taskro/maps/google-links':googleLinks,
  'expo-location':{Accuracy:{High:4},requestForegroundPermissionsAsync:async()=>({status:'granted'}),getCurrentPositionAsync:async()=>({coords:{latitude:11,longitude:77}}),reverseGeocodeAsync:async()=>[{name:'Gandhipuram',city:'Coimbatore'}],...location},
  './MapplsMap':{MapplsMap:'Map'},
  './googleAddress':{searchGoogleAddresses:search,resolveGoogleAddress:resolve,reverseGoogleAddress:async()=> 'Gandhipuram, Coimbatore'}
 });
 const button = text => host.find('Pressable',p=>p.children?.props?.children===text);
 return {host,changes,button,edit(text){host.find('TextInput',p=>p.accessibilityLabel==='Pickup search address').props.onChangeText(text);host.render();}};
}
test('booking accepts named pins without exposing coordinate entry',()=>{
 const f=field(); f.edit('Saravanampatti, Coimbatore');
 f.host.find('Map').props.onPick(11.08,77.01);f.host.render();
 assert.equal(f.changes.at(-1),undefined);
 f.button('Confirm location').props.onPress();
 assert.equal(f.changes.at(-1).label,'Saravanampatti, Coimbatore');
 assert.equal(f.changes.at(-1).latitude,11.08);
 assert.equal(f.host.find('TextInput',p=>p.placeholder==='Latitude'),undefined);
});
test('an unnamed pin cannot submit a numeric fallback label',()=>{
 const f=field();f.host.find('Map').props.onPick(11,77);f.host.render();
 f.button('Confirm location').props.onPress();assert.equal(f.changes.at(-1),undefined);
});
test('GPS resolves a place name and remains unconfirmed until confirmed',async()=>{
 const f=field();f.button('Use current location').props.onPress();await new Promise(resolve=>setTimeout(resolve,0));await f.host.flush();f.host.render();
 assert.equal(f.changes.at(-1),undefined);f.button('Confirm location').props.onPress();
 assert.equal(f.changes.at(-1).label,'Gandhipuram, Coimbatore');
});
test('typing an address alone never saves a location',()=>{
 const f=field();f.edit('Gandhinagar');assert.equal(f.changes.at(-1),undefined);
 assert.equal(f.button('Confirm location'),undefined);
});

test('selecting an autocomplete prediction resolves its exact pin before confirmation',async()=>{
 const f=field({},async()=>[{id:'selected-place',label:'Saravanampatti',address:'Saravanampatti, Coimbatore'}],async place=>({...place,latitude:11.08123,longitude:77.01234}));
 f.edit('Saravan');await new Promise(resolve=>setTimeout(resolve,650));await f.host.flush();
 const suggestion=f.host.find('Pressable',p=>p.accessibilityLabel==='Select Saravanampatti, Coimbatore');
 assert.ok(suggestion);await suggestion.props.onPress();await f.host.flush();
 assert.equal(f.host.find('Map').props.points[0].latitude,11.08123);
 assert.equal(f.changes.at(-1),undefined);
 f.button('Confirm location').props.onPress();
 assert.equal(f.changes.at(-1).longitude,77.01234);
 f.edit('Another address');assert.equal(f.host.find('Map').props.points.length,0);
 f.host.unmount();
});

test('a slow selected-place lookup cannot override a newer address edit',async()=>{
 let finish;
 const f=field({},async()=>[{id:'old-place',label:'Old place',address:'Old place, Coimbatore'}],()=>new Promise(resolve=>{finish=resolve;}));
 f.edit('Old place');await new Promise(resolve=>setTimeout(resolve,650));await f.host.flush();
 const pending=f.host.find('Pressable',p=>p.accessibilityLabel==='Select Old place, Coimbatore').props.onPress();
 f.edit('New location');finish({id:'old-place',address:'Old place, Coimbatore',latitude:11,longitude:77});await pending;await f.host.flush();
 assert.equal(f.host.find('Map').props.points.length,0);
 assert.equal(f.host.find('TextInput').props.value,'New location');f.host.unmount();
});

/* global __dirname */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const ts = require('typescript');
const React = require('react');

const root = path.join(__dirname, '..');
const app = path.join(root, 'app');

test('worker package registers distinct native identities and deep links', () => {
  const config = require('../app.json').expo;
  const customer = require('../../mobile/app.json').expo;
  assert.equal(config.extra.taskroAudience, 'worker');
  assert.notEqual(config.android.package, customer.android.package);
  assert.notEqual(config.ios.bundleIdentifier, customer.ios.bundleIdentifier);
  assert.notEqual(config.scheme, customer.scheme);
});

test('standalone routes expose worker workflows and exclude customer entrances', () => {
  for (const route of fs.readdirSync(path.resolve(root, '../mobile/app/hero'))) {
    assert.ok(fs.existsSync(path.join(app, 'hero', route)), route);
  }
  for (const route of ['demo/taskhero', 'call', 'peer-room', 'taskhero', 'onboarding/sign-in', 'onboarding/complete-profile']) {
    assert.ok(fs.existsSync(path.join(app, route + '.tsx')), route);
  }
  for (const route of ['(customer)', 'get-help.tsx', 'demo/get-help.tsx']) {
    assert.equal(fs.existsSync(path.join(app, route)), false);
  }
});

function renderGate({profile = null, session = null, recovery = 'idle', loading = false, demo = false}) {
  const Stack = Object.assign(() => null, { Protected: 'Protected', Screen: 'Screen' });
  const components = {
    'react-native': { View: 'View', StyleSheet: { create: x => x }, Platform: { OS: 'web' } },
    'expo-font': { useFonts: () => [true] },
    'expo-router': { Stack, useSegments: () => demo ? ['demo', 'taskhero'] : ['hero'] },
    'expo-status-bar': { StatusBar: 'StatusBar' },
    '../../mobile/src/lib/auth': {
      AuthProvider: 'AuthProvider', useAuth: () => ({ profile, session, loading, recovery: {status: recovery} }),
      profileAccessError: p => p.status !== 'active',
    },
    '../../mobile/src/lib/profileCompletion': { needsProfileCompletion: p => !p.work_bio },
    '../../mobile/src/features/calls/IncomingCalls': { IncomingCalls: 'IncomingCalls' },
    'react/jsx-runtime': require('react/jsx-runtime'),
  };
  const {outputText} = ts.transpileModule(fs.readFileSync(path.join(app, '_layout.tsx'), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  });
  const exports = {};
  vm.runInNewContext(outputText, {exports, require: id => components[id] ?? {}});
  const authenticatedApp = exports.default();
  const navigator = authenticatedApp.type().props.children;
  const routes = new Set();
  function visit(node) {
    if (!React.isValidElement(node) || (node.type === 'Protected' && !node.props.guard)) return;
    if (node.type === 'Screen') routes.add(node.props.name);
    if (node.type === 'IncomingCalls') routes.add('incoming');
    React.Children.forEach(node.props.children, visit);
  }
  visit(navigator.type());
  return routes;
}

test('only a complete active worker can enter work, chat and call routes', () => {
  const worker = {role:'hero', status:'active', work_bio:'Deliveries', id:'worker'};
  for (const state of [{}, {profile:worker}, {profile:{...worker,role:'customer'},session:{}},
    {profile:{...worker,status:'suspended'},session:{}}, {profile:worker,session:{},recovery:'ready'}]) {
    const routes = renderGate(state);
    for (const route of ['hero','call','peer-room','incoming','onboarding/complete-profile']) assert.equal(routes.has(route), false, route);
  }
  const incomplete = renderGate({session:{},profile:{...worker,work_bio:''}});
  assert.ok(incomplete.has('onboarding/complete-profile'));
  assert.equal(incomplete.has('hero'), false);
  const ready = renderGate({session:{},profile:worker});
  for (const route of ['hero','call','peer-room','incoming']) assert.ok(ready.has(route), route);
  assert.ok(renderGate({loading:true,demo:true}).has('demo/taskhero'));
  assert.equal(renderGate({session:{},profile:worker,demo:true}).has('incoming'), false);
});

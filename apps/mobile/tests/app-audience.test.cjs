const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

function load(file, modules) {
  const code = ts.transpileModule(fs.readFileSync(require.resolve(file), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText;
  const exports = {};
  vm.runInNewContext(code, { exports, require: id => modules[id], Error, URL, URLSearchParams });
  return exports;
}

function audience(value) {
  return load('../src/lib/appAudience.ts', {
    'expo-constants': { __esModule: true, default: { expoConfig: { extra: { taskroAudience: value } } } },
  });
}

function setup(value, storedRole) {
  const app = audience(value);
  const writes = [], routes = [], tables = [];
  const state = [], session = { user: { id: 'owner' } };
  let cursor = 0;
  const react = {
    createContext: () => ({ Provider: 'provider' }),
    createElement: (_, props) => props.value,
    useRef(initial) { const i = cursor++; return state[i] ??= { current: initial }; },
    useState(initial) {
      const i = cursor++;
      if (!(i in state)) state[i] = initial;
      return [state[i], next => { state[i] = typeof next === 'function' ? next(state[i]) : next; }];
    },
    useEffect() {},
  };
  const client = {
    auth: {
      async signUp(input) { writes.push(input); return { data: { session } }; },
      async signInWithPassword() { return { data: { session } }; },
      async getSession() { return { data: { session } }; },
      async signOut(options) { assert.equal(options.scope, 'local'); return {}; },
    },
    from(table) {
      tables.push(table);
      return { select() { return this; }, eq() { return this; }, async single() {
        return { data: table === 'profiles' ? { id: 'owner', role: storedRole, status: 'active' } : { bio: 'Delivery' } };
      } };
    },
  };
  const auth = load('../src/lib/auth.ts', {
    react, './appAudience': app, 'expo-router': { router: { replace: path => routes.push(path) } },
    './email': { normalizeEmail: value => value }, './phone': { normalizeIndianPhone: value => value },
    './supabase': { requireSupabase: () => client }, './profileCompletion': { needsProfileCompletion: () => false },
  });
  return { app, routes, writes, tables, render() { cursor = 0; return auth.AuthProvider({ children: null }); } };
}

for (const [value, role, entry, demo] of [[undefined, 'customer', '/get-help', '/demo/get-help'], ['worker', 'hero', '/taskhero', '/demo/taskhero']]) {
  test(`${role} registration and sign-out stay in the configured app`, async () => {
    const h = setup(value, role);
    assert.equal(h.app.appDemo, demo);
    const input = { signup: true, email: 'user@example.com', password: 'test-password', name: 'Sample User', phone: '9876543210' };
    await assert.rejects(h.render().authenticate({ ...input, role: role === 'hero' ? 'customer' : 'hero' }), /account for this app/);
    assert.equal(h.writes.length, 0);
    await h.render().authenticate(input);
    assert.equal(h.writes[0].options.data.role, role);
    assert.equal(h.render().profile.role, role);
    await h.render().signOut();
    assert.equal(h.render().session, null);
    assert.deepEqual(h.routes, [entry]);
  });

  test(`${role} app blocks a restored opposite-role account before loading work details`, async () => {
    const h = setup(value, role === 'hero' ? 'customer' : 'hero');
    await h.render().refresh();
    assert.equal(h.render().profile, null);
    assert.match(h.render().error, /Sign in with/);
    assert.deepEqual(h.tables, ['profiles']);
  });
}

/* global __dirname */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const ts = require('typescript');
const vm = require('node:vm');
function load(file, globals = {}) {
  const exports = {};
  const code = ts.transpileModule(fs.readFileSync(path.join(__dirname, file), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  vm.runInNewContext(code, { exports, AbortController, setTimeout, clearTimeout, URL, process: { env: {} }, ...globals });
  return exports;
}
const { createFirebaseSessionController } = load('sessionController.ts');
const { exchangeFirebaseToken } = load('token.ts');
const identity = { accessToken: 'supabase-token', userId: 'customer-1' };
const deferred = () => { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; };

test('logout during token exchange clears a late Firebase sign-in', async () => {
  const started = deferred(), finish = deferred();
  let uid = null;
  const bridge = createFirebaseSessionController({
    signOut: async () => { uid = null; },
    signIn: async current => { started.resolve(); await finish.promise; uid = current.userId; return uid; },
  });
  const pending = bridge.setSession(identity);
  await started.promise;
  const logout = bridge.setSession(null);
  finish.resolve();
  await pending; await logout;
  assert.equal(uid, null);
  assert.equal(bridge.getState().status, 'signed-out');
});

test('account switch serializes old credentials before new identity', async () => {
  const started = deferred(), finish = deferred();
  let uid = null;
  const bridge = createFirebaseSessionController({
    signOut: async () => { uid = null; },
    signIn: async current => { if (current.userId === identity.userId) { started.resolve(); await finish.promise; } uid = current.userId; return uid; },
  });
  const first = bridge.setSession(identity);
  await started.promise;
  const second = bridge.setSession({ userId: 'hero-2', accessToken: 'other' });
  finish.resolve(); await first; await second;
  assert.equal(uid, 'hero-2'); assert.equal(bridge.getState().userId, 'hero-2');
});

test('wrong Firebase uid is signed out and never published as ready', async () => {
  let signsOut = 0;
  const bridge = createFirebaseSessionController({ signOut: async () => { signsOut++; }, signIn: async () => 'wrong-user' });
  await bridge.setSession(identity);
  assert.equal(bridge.getState().status, 'error'); assert.ok(signsOut >= 2);
});

test('stopping the bridge suppresses late callbacks and signs out', async () => {
  let signIns = 0;
  const bridge = createFirebaseSessionController({ signOut: async () => {}, signIn: async () => { signIns++; return identity.userId; } });
  await bridge.stop(); await bridge.setSession(identity);
  assert.equal(signIns, 0); assert.equal(bridge.getState().status, 'signed-out');
});

test('disabled demo bridge never signs in real users', async () => {
  let signIns = 0;
  const bridge = createFirebaseSessionController({ signOut: async () => {}, signIn: async () => { signIns++; return identity.userId; } }, false);
  await bridge.setSession(identity);
  assert.equal(signIns, 0); assert.equal(bridge.getState().status, 'disabled');
});

test('failed bridge can retry without leaking provider error or tokens', async () => {
  let attempts = 0;
  const bridge = createFirebaseSessionController({ signOut: async () => {}, signIn: async () => {
    if (++attempts === 1) throw new Error('secret-token'); return identity.userId;
  } });
  await bridge.setSession(identity);
  assert.equal(bridge.getState().status, 'error'); assert.doesNotMatch(bridge.getState().error, /secret/);
  await bridge.retry(); assert.equal(bridge.getState().status, 'ready');
});

test('token exchange authenticates Supabase bearer without call data', async () => {
  let request;
  const result = await exchangeFirebaseToken('https://admin.test/api/firebase/session', identity, 'taskro-production', async (_url, init) => {
    request = init;
    return { ok: true, json: async () => ({ token: 'firebase-custom-token', uid: identity.userId, projectId: 'taskro-production' }) };
  });
  assert.equal(result.token, 'firebase-custom-token');
  assert.equal(request.headers.Authorization, 'Bearer supabase-token');
  assert.equal(request.credentials, 'omit'); assert.equal(request.cache, 'no-store');
  assert.deepEqual(JSON.parse(request.body), {});
});

test('token exchange rejects wrong project and wrong user before Firebase login', async () => {
  for (const response of [ { token: 'valid', uid: 'another-user', projectId: 'taskro-production' }, { token: 'valid', uid: identity.userId, projectId: 'foreign-project' }, { uid: identity.userId, projectId: 'taskro-production' } ]) {
    await assert.rejects(exchangeFirebaseToken('https://admin.test', identity, 'taskro-production', async () => ({ ok: true, json: async () => response })), /did not match/);
  }
});

test('server denial does not surface its response body', async () => {
  await assert.rejects(exchangeFirebaseToken('https://admin.test', identity, 'taskro-production', async () => ({ ok: false, status: 403, json: async () => ({ error: 'secret' }) })), /unavailable for this account/);
});

test('endpoint allows HTTPS and localhost development but rejects remote HTTP and credentials', () => {
  for (const endpoint of ['http://evil.test/session', 'https://user:pass@admin.test/session', 'javascript:alert(1)']) {
    const config = load('config.ts', { process: { env: { EXPO_PUBLIC_FIREBASE_SESSION_URL: endpoint } } });
    assert.throws(() => config.firebaseSessionEndpoint());
  }
  const config = load('config.ts', { process: { env: { EXPO_PUBLIC_FIREBASE_SESSION_URL: 'http://localhost:3000/api/firebase/session' } } });
  assert.match(config.firebaseSessionEndpoint(), /^http:\/\/localhost/);
  assert.equal(config.readFirebaseConfig(), null);
});

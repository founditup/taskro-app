/* global __dirname */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const ts = require('typescript');
const vm = require('node:vm');
function setup(options = {}) {
  const requests = [], operations = [];
  const user = { uid: 'firebase-provider-id', displayName: 'Customer', phoneNumber: '+919876543210', getIdToken: async () => 'firebase-id-token' };
  const auth = { currentUser: user, authStateReady: async () => {} };
  const client = { auth: {
    getSession: async () => ({ data: { session: options.existing ? { access_token: 'supabase-current-bearer', user: { id: 'supabase-linked-id' } } : null } }),
    setSession: async tokens => { operations.push(['setSession', tokens]); return { data: { session: { user: { id: options.wrongLinked ? 'wrong' : 'supabase-linked-id' } } }, error: null }; },
    signOut: async () => { operations.push(['supabase-signOut']); },
  } };
  const sdk = {
    GoogleAuthProvider: class { setCustomParameters() {} },
    signInWithPopup: async () => { if (options.popupError) throw { code: options.popupError }; return { user }; },
    signInWithRedirect: async () => { operations.push(['redirect']); },
    getRedirectResult: async () => options.redirectResult ? { user } : null,
    RecaptchaVerifier: class { clear() { operations.push(['recaptcha-clear']); } },
    signInWithPhoneNumber: async (_auth, phone) => { operations.push(['phone', phone]); if (options.phoneError) throw new Error('provider unavailable'); return { confirm: async code => { operations.push(['code', code]); return { user }; } }; },
    signOut: async () => { operations.push(['firebase-signOut']); },
  };
  const modules = { 'firebase/auth': sdk, './client': { getFirebaseRuntime: async () => ({ auth, projectId: 'taskro-production' }) },
    './config': { firebaseSessionEndpoint: () => 'https://admin.test/api/firebase/session', readFirebaseConfig: () => ({ projectId: 'taskro-production' }) } };
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname, 'social.web.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, {
    exports, require: id => modules[id], AbortController, setTimeout, clearTimeout, process: { env: { EXPO_PUBLIC_FIREBASE_SOCIAL_ENABLED: 'true' } },
    fetch: async (_url, init) => { requests.push(init); if (options.changeIdentity) auth.currentUser = { uid: 'other' }; return {
      ok: !options.httpError, status: options.httpError || 200,
      json: async () => ({ access_token: 'supabase-access', refresh_token: 'supabase-refresh', userId: 'supabase-linked-id' }),
    }; },
  });
  return { api: exports, requests, operations, user, auth, client };
}

test('Google provider exchanges verified Firebase token for distinct linked Supabase session', async () => {
  const { api, client, requests, operations } = setup();
  const session = await api.signInGoogle('customer', client);
  assert.equal(session.user.id, 'supabase-linked-id');
  assert.equal(JSON.parse(requests[0].body).idToken, 'firebase-id-token');
  assert.equal(JSON.parse(requests[0].body).role, 'customer');
  assert.equal(requests[0].credentials, 'omit'); assert.equal(operations[0][0], 'setSession');
  assert.doesNotMatch(requests[0].body, /password|customToken/);
});
test('authenticated account linking passes the existing Supabase bearer', async () => {
  const { api, client, user, requests } = setup({ existing: true });
  await api.connectFirebaseIdentity(user, 'hero', client, undefined, { linkExisting: true });
  assert.equal(requests[0].headers.Authorization, 'Bearer supabase-current-bearer');
});
test('phone identity conflict does not install any Supabase session', async () => {
  const { api, client, user, operations } = setup({ httpError: 409 });
  await assert.rejects(api.connectFirebaseIdentity(user, 'customer', client), /Sign in with email and password first/);
  assert.equal(operations.some(operation => operation[0] === 'setSession'), false);
  assert.equal(operations.at(-1)[0], 'firebase-signOut');
});
test('identity switch before session install rejects instead of linking the wrong user', async () => {
  const { api, client, user, operations } = setup({ changeIdentity: true });
  await assert.rejects(api.connectFirebaseIdentity(user, 'customer', client), /session changed/);
  assert.equal(operations.some(operation => operation[0] === 'setSession'), false);
});
test('unexpected Supabase user fails closed and clears returned session', async () => {
  const { api, client, user, operations } = setup({ wrongLinked: true });
  await assert.rejects(api.connectFirebaseIdentity(user, 'customer', client), /establish/);
  assert.ok(operations.some(operation => operation[0] === 'supabase-signOut'));
});
test('popup blocked uses redirect; cancellation does not invoke redirect', async () => {
  const blocked = setup({ popupError: 'auth/popup-blocked' });
  assert.equal(await blocked.api.signInGoogle('customer', blocked.client), null);
  assert.equal(blocked.operations[0][0], 'redirect');
  const cancelled = setup({ popupError: 'auth/popup-closed-by-user' });
  await assert.rejects(cancelled.api.signInGoogle('customer', cancelled.client));
  assert.equal(cancelled.operations.length, 0);
});
test('phone flow validates number and code, clears reCAPTCHA on delivery error', async () => {
  const { api, client, operations } = setup();
  await assert.rejects(api.beginPhoneSignIn('123', {}), /valid 10-digit/);
  const challenge = await api.beginPhoneSignIn('+919876543210', {});
  await assert.rejects(api.confirmPhoneSignIn(challenge.confirmation, 'xx', 'hero', client), /6-digit/);
  await api.confirmPhoneSignIn(challenge.confirmation, '123456', 'hero', client, 'Hero Name');
  assert.ok(operations.some(operation => operation[0] === 'code'));
  const failed = setup({ phoneError: true });
  await assert.rejects(failed.api.beginPhoneSignIn('+919876543210', {}), /provider unavailable/);
  assert.equal(failed.operations.at(-1)[0], 'recaptcha-clear');
});

test('normal sign-in never forwards a preexisting Supabase bearer without explicit linking', async () => {
  const { api, client, user, requests } = setup({ existing: true });
  await api.connectFirebaseIdentity(user, 'customer', client);
  assert.equal(requests[0].headers.Authorization, undefined);
});
test('explicit linking requires an existing Supabase sign-in', async () => {
  const { api, client, user, requests } = setup();
  await assert.rejects(api.connectFirebaseIdentity(user, 'customer', client, undefined, { linkExisting: true }), /Sign in with email and password/);
  assert.equal(requests.length, 0);
});

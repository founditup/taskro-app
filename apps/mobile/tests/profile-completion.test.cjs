const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
function load(path, modules = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(require.resolve(path), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, { exports, require: name => modules[name] });
  return exports;
}
const phone = load('../src/lib/phone.ts');
const { personalDetails, workDetails, needsProfileCompletion } = load('../src/lib/profileCompletion.ts', { './phone': phone });
const customer = { status: 'active', full_name: 'Test Customer', phone: '+919876543210', role: 'customer' };
test('existing accounts need valid personal details; completed customers can proceed', () => {
  assert.equal(needsProfileCompletion(customer), false);
  for (const changes of [{ phone: null }, { phone: '123' }, { full_name: ' ' }]) assert.equal(needsProfileCompletion({ ...customer, ...changes }), true);
  assert.equal(personalDetails(' Test Customer ', '98765 43210').phone, customer.phone);
});
test('Hero work details are required independently of optional KYC', () => {
  assert.equal(needsProfileCompletion({ ...customer, role: 'hero', work_bio: null, kyc_status: 'approved' }), true);
  assert.equal(needsProfileCompletion({ ...customer, role: 'hero', work_bio: 'Furniture assembly', kyc_status: 'not_started' }), false);
});
test('work preferences enforce database radius bounds before saving', () => {
  assert.equal(workDetails(' Assembly ', '0.5').service_radius_m, 500);
  assert.equal(workDetails('Assembly', '100').service_radius_m, 100000);
  for (const radius of ['', '0', '100.1', 'NaN', '-1', '0.5001']) assert.throws(() => workDetails('Assembly', radius));
  assert.throws(() => workDetails(' ', '10'));
  assert.throws(() => workDetails('x'.repeat(501), '10'));
});
const completion = { personalDetails, workDetails, needsProfileCompletion };
function authWith(client, role = 'customer') {
  return load('../src/lib/auth.ts', {
    './appAudience': { appRole: role, appEntry: role === 'hero' ? '/taskhero' : '/get-help', appHome: role === 'hero' ? '/hero' : '/(customer)/home' },
    react: { createContext: () => ({}) }, './supabase': { requireSupabase: () => client },
    './profileCompletion': completion, './phone': phone, './email': {}, 'expo-linking': {},
    'react-native': { Platform: { OS: 'web' } },
  });
}
test('post-login destination gates missing details before either role home', () => {
  const auth = authWith({});
  assert.equal(auth.accountHome({ ...customer, phone: null }), '/onboarding/complete-profile');
  assert.equal(auth.accountHome(customer), '/(customer)/home');
  assert.equal(auth.accountHome({ ...customer, role: 'hero' }), '/get-help');
  const worker = authWith({}, 'hero');
  assert.equal(worker.accountHome(customer), '/taskhero');
  assert.equal(worker.accountHome({ ...customer, role: 'hero' }), '/onboarding/complete-profile');
  assert.equal(worker.accountHome({ ...customer, role: 'hero', work_bio: 'Delivery' }), '/hero');
});
test('Hero profile read includes persisted work bio and fails closed on missing work row', async () => {
  const calls = [];
  let workError = false;
  const auth = authWith({ from(table) {
    return { select(columns) { calls.push([table, columns]); return this; }, eq(key, owner) { assert.equal(owner, 'owner'); return this; }, async single() {
      return table === 'profiles' ? { data: { ...customer, id: 'owner', role: 'hero' }, error: null }
        : workError ? { data: null, error: { message: 'Missing row' } } : { data: { bio: 'Delivery' }, error: null };
    } };
  } }, 'hero');
  const profile = await auth.fetchProfile('owner');
  assert.equal(profile.work_bio, 'Delivery');
  assert.equal(calls[1][0], 'hero_profiles');
  workError = true;
  await assert.rejects(auth.fetchProfile('owner'), /work profile/);
});

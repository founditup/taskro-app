const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

function setup({ path = '/taskhero', params = {}, session = null, profile = null, history = false } = {}) {
  const calls = [];
  const router = { canGoBack: () => history, back: () => calls.push('back'), replace: href => calls.push(JSON.parse(JSON.stringify(href))) };
  const imports = {
    'expo-router': { router, usePathname: () => path, useLocalSearchParams: () => params },
    './auth': {
      useAuth: () => ({ session, profile }),
      profileAccessError: p => p.status !== 'active' ? 'blocked' : null,
      accountHome: p => p.incomplete ? '/onboarding/complete-profile' : p.role === 'hero' ? '/hero' : '/(customer)/home',
    },
  };
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(require.resolve('../src/lib/useSafeBack.ts'), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText, { exports, require: name => imports[name] });
  return { back: role => exports.useSafeBack(role)(), calls };
}

for (const path of ['/get-help', '/taskhero']) {
  test(`direct ${path} replaces with onboarding within the app`, () => {
    const app = setup({ path }); app.back();
    assert.deepEqual(app.calls, ['/onboarding']);
  });
}
test('real app history pops without replacing the current flow', () => {
  const app = setup({ history: true }); app.back();
  assert.deepEqual(app.calls, ['back']);
});
for (const [role, home] of [['customer', '/(customer)/home'], ['hero', '/hero']]) {
  test(`live ${role} account wins over the entry route or preferred role`, () => {
    const app = setup({ session: {}, profile: { role, status: 'active' } }); app.back(role === 'hero' ? 'customer' : 'hero');
    assert.deepEqual(app.calls, [home]);
  });
}
test('incomplete accounts still use profile completion', () => {
  const app = setup({ session: {}, profile: { role: 'hero', status: 'active', incomplete: true } }); app.back();
  assert.deepEqual(app.calls, ['/onboarding/complete-profile']);
});
test('blocked or stale profiles do not choose a protected account home', () => {
  for (const session of [null, {}]) {
    const app = setup({ session, profile: { role: 'hero', status: 'suspended' } }); app.back();
    assert.deepEqual(app.calls, ['/onboarding']);
  }
});
test('sign-in query and preferred role cannot switch the fallback app', () => {
  const app = setup({ path: '/onboarding/sign-in', params: { role: 'hero' } }); app.back();
  assert.deepEqual(app.calls, ['/onboarding']);
  const changed = setup({ path: '/onboarding/sign-in' }); changed.back('hero');
  assert.deepEqual(changed.calls, app.calls);
});

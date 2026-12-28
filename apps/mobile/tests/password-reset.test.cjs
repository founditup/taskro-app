const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

const source = fs.readFileSync(require.resolve('../src/lib/auth.ts'), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const emailSource = fs.readFileSync(require.resolve('../src/lib/email.ts'), 'utf8');
const emailModule = {};
vm.runInNewContext(ts.transpileModule(emailSource, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, { exports: emailModule });

function load(platform = 'web', result = { error: null }, scheme = 'taskro') {
  const requests = [];
  const exports = {};
  const client = { auth: { resetPasswordForEmail: async (...args) => { requests.push(args); return result; } } };
  const modules = {
    react: { createContext: () => ({}) },
    'expo-linking': { createURL: (path, options) => `${scheme}://${path.slice(1)}?mode=${options.queryParams.mode}` },
    'react-native': { Platform: { OS: platform } },
    './supabase': { requireSupabase: () => client },
    './email': emailModule,
  };
  vm.runInNewContext(compiled, {
    exports, require: name => modules[name], URL, URLSearchParams, Error,
    window: { location: { origin: 'https://app.taskro.example' } },
  });
  return { auth: exports, requests };
}

test('reset request normalizes email and uses the exact web callback', async () => {
  const { auth, requests } = load();
  await auth.requestPasswordReset(' Person@Example.IN ');
  assert.equal(requests[0][0], 'person@example.in');
  assert.equal(requests[0][1].redirectTo, 'https://app.taskro.example/onboarding/sign-in?mode=reset');
  await assert.rejects(auth.requestPasswordReset('invalid'), /valid email/);
  assert.equal(requests.length, 1);
});

test('server throttling is reported without claiming that a reset email was sent', async () => {
  const { auth } = load('web', { error: new Error('over_email_send_rate_limit') });
  await assert.rejects(auth.requestPasswordReset('person@example.in'), /over_email_send_rate_limit/);
  assert.match(auth.authError(new Error('too many requests')), /wait a few minutes/);
});

test('only the reset route and same origin accept recovery parameters', () => {
  const { auth } = load();
  const valid = auth.recoveryParams('https://app.taskro.example/onboarding/sign-in?mode=reset#access_token=a&refresh_token=b&type=recovery');
  assert.equal(valid.accessToken, 'a');
  assert.equal(valid.refreshToken, 'b');
  assert.equal(valid.type, 'recovery');
  assert.equal(auth.recoveryParams('https://evil.example/onboarding/sign-in?mode=reset#access_token=a'), null);
  assert.equal(auth.recoveryParams('https://app.taskro.example/onboarding/sign-in?mode=signup#access_token=a'), null);
});

test('native callback is scoped to the app scheme', () => {
  const { auth } = load('ios');
  assert.equal(auth.passwordResetRedirect(), 'taskro://onboarding/sign-in?mode=reset');
  assert.equal(auth.recoveryParams('taskro://onboarding/sign-in?mode=reset#type=recovery').type, 'recovery');
  assert.equal(auth.recoveryParams('https://app.taskro.example/onboarding/sign-in?mode=reset'), null);
});


test('worker native recovery accepts the worker callback and rejects a customer callback', () => {
  const { auth } = load('ios', { error: null }, 'taskhero');
  assert.equal(auth.passwordResetRedirect(), 'taskhero://onboarding/sign-in?mode=reset');
  assert.equal(auth.recoveryParams(auth.passwordResetRedirect() + '#type=recovery').type, 'recovery');
  assert.equal(auth.recoveryParams('taskro://onboarding/sign-in?mode=reset'), null);
  assert.equal(auth.recoveryParams('taskhero://foreign/onboarding/sign-in?mode=reset'), null);
});

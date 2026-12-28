const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const api = {};
const compiled = ts.transpileModule(fs.readFileSync(require.resolve('./completion.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
vm.runInNewContext(compiled, { exports: api, require: () => ({}), Date, Number, Set, Error });
const fake = data => ({ rpc: async () => ({ data, error: null }) });
const future = () => new Date(Date.now() + 120000).toISOString();
test('completion stage excludes early and terminal tasks', () => {
  for (const status of ['draft', 'assigned', 'started', 'in_progress', 'completed', 'cancelled']) assert.equal(api.canVerifyCompletion(status), false);
  assert.equal(api.canVerifyCompletion('awaiting_confirmation'), true);
  assert.equal(api.canVerifyCompletion('proof_submitted'), false);
});
test('codes retain leading zeroes and reject coerced or mixed input', () => {
  assert.equal(api.isCompletionCode('012345'), true);
  for (const code of ['12345', '1234567', ' 123456', '123a56', '１２３４５６']) assert.equal(api.isCompletionCode(code), false);
});
test('expiry uses server timestamp and invalid timestamps fail closed', () => {
  assert.equal(api.completionSecondsRemaining('2026-01-01T00:00:10Z', Date.parse('2026-01-01T00:00:00Z')), 10);
  assert.equal(api.completionSecondsRemaining('2026-01-01T00:00:10Z', Date.parse('2026-01-01T00:01:00Z')), 0);
  assert.equal(api.completionSecondsRemaining('garbage'), 0);
  assert.equal(api.completionSecondsRemaining(null), 0);
});
test('status response cannot leak code or unrequested fields', async () => {
  const status = await api.getCompletionCodeStatus('task', fake({ status: 'active', code: '012345', secret: 'hidden', expires_at: future(), attempts_remaining: 3 }));
  assert.equal(status.code, undefined); assert.equal(status.secret, undefined); assert.equal(status.attempts_remaining, 3);
  await assert.rejects(api.getCompletionCodeStatus('task', fake({ status: 'invented' })), /status is unavailable/);
});
test('issue accepts only six digit nonexpired server codes', async () => {
  const issued = await api.issueCompletionCode('task', fake({ ok: true, code: '012345', expires_at: future() }));
  assert.equal(issued.code, '012345');
  for (const payload of [{ ok: true, code: 123456, expires_at: future() }, { ok: true, code: '123456', expires_at: '2020-01-01' }, { ok: true }]) await assert.rejects(api.issueCompletionCode('task', fake(payload)), /No valid completion code/);
});
test('verify requires an explicit boolean server result', async () => {
  assert.equal((await api.verifyCompletionCode('task', '012345', 2, fake({ ok: true, task: { id: 'task', status: 'completed' } }))).verified, true);
  assert.equal((await api.verifyCompletionCode('task', '012345', 2, fake({ ok: false, error: 'invalid_code' }))).verified, false);
  for (const payload of [null, {}, { status: 'completed' }, { ok: 'true' }, { ok: true, task: { id: 'wrong', status: 'completed' } }, { ok: true, task: { id: 'task', status: 'in_progress' } }]) await assert.rejects(api.verifyCompletionCode('task', '012345', 2, fake(payload)));
});
test('invalid codes never reach the server', async () => {
  let calls = 0;
  await assert.rejects(api.verifyCompletionCode('task', '123', 2, { rpc: async () => { calls++; return { data: { verified: true }, error: null }; } }), /6-digit/);
  assert.equal(calls, 0);
});
test('server errors never echo a submitted code or provider details', async () => {
  await assert.rejects(api.verifyCompletionCode('task', '012345', 2, { rpc: async () => ({ data: null, error: { code: 'XX000', message: 'secret code 012345' } }) }), error => !error.message.includes('012345') && /Unable to verify/.test(error.message));
  await assert.rejects(api.getCompletionCodeStatus('task', { rpc: async () => ({ data: null, error: { code: '42501', message: 'denied' } }) }), /session cannot access/);
});

test('request reports rate limits without echoing code or resetting expiry', async () => {
  await assert.rejects(api.issueCompletionCode('task', fake({ ok: false, error: 'rate_limited', code: '012345', retry_at: future() })), error => /wait/.test(error.message) && !!error.retryAt && !error.message.includes('012345'));
});
test('verification preserves committed failure metadata and sends optimistic version', async () => {
  let seen;
  const result = await api.verifyCompletionCode('task', '012345', 12, { rpc: async (name,args) => { seen = { name, args }; return { data: { ok: false, error: 'locked', attempts_remaining: 0, retry_at: future() }, error: null }; } });
  assert.equal(seen.name, 'complete_task_with_code');
  assert.equal(seen.args.p_expected_version, 12);
  assert.equal(result.verified, false); assert.equal(result.attempts_remaining, 0); assert.ok(result.retry_at);
});

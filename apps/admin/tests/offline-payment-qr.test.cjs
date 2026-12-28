const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const compiled = ts.transpileModule(fs.readFileSync(require.resolve('../lib/offline-payment-qr.ts'), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText;
function load(identity = { id: 'admin', roles: ['operations'] }, uploadError = null) {
  const calls = [], exports = {};
  vm.runInNewContext(compiled, { exports, crypto: { randomUUID: () => 'unique-id' }, require: () => ({
    requireAdmin: async () => identity,
    getSupabase: () => ({ storage: { from(bucket) { return { async upload(path, file, options) {
      calls.push({ bucket, path, file, options }); return { data: { path }, error: uploadError };
    } }; } } }),
  }) });
  return { ...exports, calls };
}
test('company QR rejects empty, oversized and unsupported image types before upload', async () => {
  const qr = load();
  for (const file of [{ type: 'image/svg+xml', size: 10 }, { type: 'image/png', size: 0 }, { type: 'image/png', size: 5242881 }]) {
    await assert.rejects(qr.uploadCompanyQr('admin', file), /maximum 5 MB/);
  }
  assert.equal(qr.calls.length, 0);
});
test('only current finance, operations and super admins can upload receiving QR', async () => {
  for (const role of ['finance', 'operations', 'super_admin']) {
    const qr = load({ id: 'admin', roles: [role] });
    assert.equal(await qr.uploadCompanyQr('admin', { type: 'image/png', size: 5242880 }), 'company/unique-id.png');
    assert.equal(qr.calls[0].bucket, 'company-payment-qr');
    assert.equal(qr.calls[0].options.upsert, false);
  }
  for (const identity of [{ id: 'other', roles: ['finance'] }, { id: 'admin', roles: ['support'] }, { id: 'admin', roles: [] }]) {
    const qr = load(identity);
    await assert.rejects(qr.uploadCompanyQr('admin', { type: 'image/jpeg', size: 10 }), /administrator required/);
    assert.equal(qr.calls.length, 0);
  }
});
test('upload failure propagates without saving settings or confirming a payment', async () => {
  const qr = load(undefined, new Error('Storage unavailable'));
  await assert.rejects(qr.uploadCompanyQr('admin', { type: 'image/webp', size: 10 }), /Storage unavailable/);
});

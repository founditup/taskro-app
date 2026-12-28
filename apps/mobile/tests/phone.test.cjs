const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

const source = fs.readFileSync(require.resolve('../src/lib/phone.ts'), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const phone = {};
vm.runInNewContext(compiled, { exports: phone });

test('common Indian mobile formats share one account identifier', () => {
  for (const input of ['9876543210', '+91 98765 43210', '919876543210', '09876543210', '00919876543210']) {
    assert.equal(phone.normalizeIndianPhone(input), '+919876543210');
    assert.equal(phone.phoneEmail(input), '919876543210@accounts.taskro.app');
  }
});

test('names, email addresses and non-Indian numbers are not accepted as phones', () => {
  for (const input of ['karthikeyan', 'name@example.com', '', '5876543210', '+1 9876543210', '987654321']) {
    assert.throws(() => phone.normalizeIndianPhone(input));
  }
});

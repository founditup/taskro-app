const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

const source = fs.readFileSync(require.resolve('../src/lib/email.ts'), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const emailModule = {};
vm.runInNewContext(compiled, { exports: emailModule });

test('email signup accepts normalized addresses without a phone', () => {
  assert.equal(emailModule.normalizeEmail('  Person@Example.IN  '), 'person@example.in');
});

test('email signup rejects invalid addresses and phone-only identifiers', () => {
  for (const input of ['', '9876543210', 'person@', '@example.in', 'person example.in']) {
    assert.throws(() => emailModule.normalizeEmail(input));
  }
});

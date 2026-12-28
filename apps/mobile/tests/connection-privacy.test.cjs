/* global __dirname */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const source = fs.readFileSync(path.join(__dirname, '../src/features/connections/privacy.ts'), 'utf8');
const exportsObject = {};
vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, { exports: exportsObject });
test('direct typed phone contacts and common links are blocked', () => {
  for (const value of ['Call +91 98765 43210', '9876543210', '9.8.7.6.5.4.3.2.1.0', '９８７６５４３２１０', 'wa.me/919876543210', 'one two three four five six seven eight nine zero']) {
    assert.equal(exportsObject.containsPhoneNumber(value), true);
    assert.throws(() => exportsObject.validatePeerText(value), /Phone numbers/);
  }
});
test('task text and small prices are still allowed', () => {
  for (const value of ['Please collect 2 bags at 5 pm.', 'My budget is ₹500.', 'Can you help with cleaning?', 'The task date is 2026-10-29.']) assert.equal(exportsObject.validatePeerText(value), value);
  assert.throws(() => exportsObject.validatePeerText('   '));
  assert.throws(() => exportsObject.validatePeerText('a'.repeat(5001)));
});
test('WebRTC transport does not persist media or SDP', () => {
  const peer = fs.readFileSync(path.join(__dirname, '../src/features/connections/peer.ts'), 'utf8');
  assert.ok(peer.includes('private: true'));
  assert.ok(!peer.includes('createDataChannel'));
  assert.ok(!peer.includes('.insert('));
  assert.ok(!peer.includes('.upload('));
  assert.ok(!peer.includes('localStorage'));
  const data = fs.readFileSync(path.join(__dirname, '../src/features/connections/data.ts'), 'utf8');
  assert.ok(!data.includes("from('direct_messages')"));
});

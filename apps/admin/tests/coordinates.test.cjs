const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const exportsForTest = {};
vm.runInNewContext(ts.transpileModule(fs.readFileSync(require('node:path').join(__dirname, '../lib/coordinates.ts'), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText, { exports: exportsForTest });
const { validCoordinates } = exportsForTest;
test('missing and malformed coordinates never become saved pins', () => {
  for (const value of [null, undefined, '', '  ', false, true, NaN, Infinity, {}, []]) {
    assert.equal(validCoordinates(value, 77), false);
    assert.equal(validCoordinates(12, value), false);
  }
  assert.equal(validCoordinates(91, 77), false);
  assert.equal(validCoordinates(12, -181), false);
});
test('numeric database strings and geographic boundaries are valid', () => {
  for (const [lat, lng] of [[12.97, 77.59], ['12.97', '77.59'], [0, 0], [-90, -180], [90, 180]]) {
    assert.equal(validCoordinates(lat, lng), true);
  }
});

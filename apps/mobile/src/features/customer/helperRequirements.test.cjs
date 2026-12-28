const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const api = {};
vm.runInNewContext(ts.transpileModule(fs.readFileSync(require.resolve('./helperRequirements.ts'), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText, { exports: api });
const requirements = { helperType: 'regular', vehicle: 'none', durationUnit: 'hours', durationCount: 1.5 };

test('all helper, vehicle and duration choices round trip and render readable text', () => {
  for (const helperType of ['regular', 'heavy']) for (const vehicle of ['none', '2w', '3w', '4w']) for (const durationUnit of ['hours', 'days']) {
    const value = { ...requirements, helperType, vehicle, durationUnit };
    const stored = api.serializeHelperRequirements(value);
    assert.deepEqual(JSON.parse(JSON.stringify(api.parseHelperRequirements(stored))), value);
    assert.match(api.formatHelperRequirements(stored), /helper · .+ · 1.5 (hours|days)/);
  }
  assert.match(api.formatHelperRequirements({ ...requirements, durationCount: 1 }), /1 hour$/);
});

test('free text, malformed JSON and nonobject JSON survive serialization', () => {
  for (const instructions of ['Use rear entrance', '{broken', '[1,2]', 'null', '42']) {
    assert.equal(api.parseHelperRequirements(instructions), null);
    assert.equal(api.formatHelperRequirements(instructions), '');
    assert.equal(JSON.parse(api.serializeHelperRequirements(requirements, instructions)).instructions, instructions);
  }
});

test('unrelated instructions fields survive replacing requirements', () => {
  const original = { notes: 'Call on arrival', future: { other: 1 }, helperRequirements: { ...requirements, vehicle: '2w' } };
  assert.deepEqual(JSON.parse(api.serializeHelperRequirements(requirements, JSON.stringify(original))), { ...original, helperRequirements: requirements });
});

test('invalid requirements cannot be serialized and malformed persisted requirements do not render', () => {
  for (const patch of [{ helperType: 'other' }, { vehicle: 'car' }, { durationUnit: 'weeks' }, { durationCount: '2' }, { durationCount: 0 }, { durationCount: -1 }, { durationCount: NaN }, { durationCount: Infinity }, { durationCount: Number.MAX_VALUE }]) {
    const invalid = { ...requirements, ...patch };
    assert.throws(() => api.serializeHelperRequirements(invalid), /valid positive duration/);
    assert.equal(api.parseHelperRequirements({ helperRequirements: invalid }), null);
  }
});


test('duration caps keep bookings within 30 days and PostgreSQL integer minutes', () => {
  for (const [durationUnit, maximum] of [['hours', 720], ['days', 30]]) {
    assert.equal(api.validateHelperRequirements({ ...requirements, durationUnit, durationCount: maximum }).durationCount, maximum);
    assert.throws(() => api.validateHelperRequirements({ ...requirements, durationUnit, durationCount: maximum + 0.01 }), /up to 720 hours or 30 days/);
    assert.throws(() => api.validateHelperRequirements({ ...requirements, durationUnit, durationCount: 2147483647 }), /valid positive duration/);
  }
});

test('review and Hero distinguish driving skills from bringing a vehicle with no duration estimate', () => {
  for (const vehicle of ['2w', '3w', '4w']) {
    for (const vehicleMode of ['driving_only', 'with_vehicle']) {
      const choice = { ...requirements, vehicle, vehicleMode, durationCount: null };
      const stored = api.serializeHelperRequirements(choice);
      assert.deepEqual(JSON.parse(stored).helperRequirements, choice);
      const label = api.formatHelperRequirements(choice);
      assert.equal(api.formatHelperRequirements(stored), label);
      assert.match(label, vehicleMode === 'driving_only' ? /driving skills only/ : /Driver with/);
      assert.match(label, /Duration unspecified/);
    }
  }
  assert.throws(() => api.validateHelperRequirements({ ...requirements, vehicleMode: 'with_vehicle' }));
});

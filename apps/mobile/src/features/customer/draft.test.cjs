const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

const source = fs.readFileSync(require.resolve('./draft.ts'), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;

function setup(method, settingsError = null, existingTask = null, settingsOverride = null) {
  const storage = new Map();
  const writes = [];
  const calls = [];
  const savedStops = [];
  const task = { id: 'task-1', status: 'draft', version: 1, payment_method: method, customer_budget_paise: 5000 };
  const settings = settingsOverride ?? { is_active: true, instructions: 'Pay with admin details', payment_link: 'https://pay.example.com' };
  const client = {
    from(table) {
      const query = {
        table,
        select() { return this; },
        eq() { return this; },
        order() { return this; },
        async maybeSingle() { return { data: settingsError ? null : settings, error: settingsError }; },
        insert(value) {
          writes.push({ table, value });
          if (table === 'task_stops') savedStops.push({ sequence_no: value.sequence_no });
          if (table === 'tasks') { task.pricing_status = value.pricing_status; task.customer_budget_paise = value.customer_budget_paise; task.instructions = value.instructions; task.estimated_duration_minutes = value.estimated_duration_minutes; }
          return { async select() { return { data: table === 'tasks' ? [task] : [{ id: 'stop-1' }], error: null }; } };
        },
      };
      return query;
    },
    async rpc(name, args) { calls.push({ name, args }); return { error: null }; },
  };
  const draftModule = {};
  vm.runInNewContext(compiled, {
    exports: draftModule,
    require(name) {
      if (name.includes('async-storage')) return { async setItem(key, value) { storage.set(key, value); }, async getItem(key) { return storage.get(key); } };
      if (name === './taskMedia') return { async restoreTaskMedia() {} };
      if (name.includes('supabase')) return { requireSupabase: () => client };
      if (name === './live') return {
        userId: async () => 'customer-1',
        rows: async query => query.table === 'tasks' ? existingTask ? [existingTask] : [] : savedStops,
      };
      if (name === './helperRequirements') {
        const helperModule = {};
        const helperSource = fs.readFileSync(require.resolve('./helperRequirements.ts'), 'utf8');
        vm.runInNewContext(ts.transpileModule(helperSource, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, { exports: helperModule });
        return helperModule;
      }
      if (name === './payment') return {
        missingSettingsSchema: error => error.code === 'PGRST205',
        normalizeSettings: row => {
          const paymentExports = {};
          vm.runInNewContext(ts.transpileModule(fs.readFileSync(require.resolve('./payment.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText,
            { exports: paymentExports, require: () => ({}), URL, URLSearchParams });
          return paymentExports.normalizeSettings(row);
        },
      };
      throw new Error(`Unexpected import: ${name}`);
    },
  });
  const draft = {
    owner: 'customer-1', key: 'key-1', categoryId: 'category-1', categoryName: 'Custom',
    title: 'Help with task', description: 'Task details', budgetPaise: 5000,
    paymentMethod: method, bookingMode: 'instant', timing: 'asap', scheduledFor: null,
    points: [{ id: 'location-1', label: 'Home', latitude: 12, longitude: 77 }],
  };
  return { draftModule, draft, writes, calls };
}

test('online booking stops at payment_pending without claiming payment or dispatching', async () => {
  const { draftModule, draft, writes, calls } = setup('online');
  assert.equal(await draftModule.submitDraft(draft), 'task-1');
  assert.equal(writes.find(write => write.table === 'tasks').value.status, 'draft');
  assert.equal(writes.find(write => write.table === 'tasks').value.payment_method, 'online');
  assert.deepEqual([...new Set(writes.map(write => write.table))].sort(), ['task_stops', 'tasks']);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].name, 'transition_task_status');
  assert.equal(calls[0].args.p_to, 'payment_pending');
  assert.equal(calls[0].args.p_expected_version, 1);
});

test('cash booking keeps its existing submission path', async () => {
  const { draftModule, draft, calls } = setup('cash');
  assert.equal(await draftModule.submitDraft(draft), 'task-1');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].name, 'submit_cash_task');
});

test('older saved drafts continue to use cash', async () => {
  const { draftModule, draft, calls } = setup('cash');
  delete draft.paymentMethod;
  assert.equal(await draftModule.submitDraft(draft), 'task-1');
  assert.equal(calls[0].name, 'submit_cash_task');
});

test('missing admin settings prevent online task creation', async () => {
  const { draftModule, draft, writes, calls } = setup('online', { code: 'PGRST205' });
  await assert.rejects(draftModule.submitDraft(draft), /payment details are not available/);
  assert.equal(writes.length, 0);
  assert.equal(calls.length, 0);
});

test('a task with an audio brief is published only after its media is prepared', async () => {
  const { draftModule, draft, calls } = setup('cash');
  draft.media = { id: 'audio-1', recorded: false };
  await draftModule.submitDraft(draft, async taskId => {
    assert.equal(taskId, 'task-1');
    assert.equal(calls.length, 0);
    draft.media.recorded = true;
  });
  assert.equal(calls[0].name, 'submit_cash_task');
});

test('a failed audio upload leaves a draft instead of publishing an incomplete request', async () => {
  const { draftModule, draft, calls } = setup('cash');
  draft.media = { id: 'audio-1', recorded: false };
  await assert.rejects(draftModule.submitDraft(draft, async () => { throw new Error('Upload failed'); }), /Upload failed/);
  assert.equal(calls.length, 0);
});

test('a resume path cannot skip an unuploaded task brief', async () => {
  const { draftModule, draft, calls } = setup('cash');
  draft.media = { id: 'audio-1', recorded: false };
  await assert.rejects(draftModule.submitDraft(draft), /upload your task brief/);
  assert.equal(calls.length, 0);
});

const requirements = { helperType: 'heavy', vehicle: '3w', durationUnit: 'days', durationCount: 2 };
test('helper requirements persist with instructions before real cash submission', async () => {
  const { draftModule, draft, writes, calls } = setup('cash');
  draft.helperRequirements = requirements;
  draft.instructions = JSON.stringify({ access: 'Side entrance', unrelated: { fragile: true } });
  await draftModule.submitDraft(draft);
  const inserted = writes.find(write => write.table === 'tasks').value;
  assert.deepEqual(JSON.parse(inserted.instructions), { access: 'Side entrance', unrelated: { fragile: true }, helperRequirements: requirements });
  assert.equal(inserted.customer_budget_paise, 5000);
  assert.equal(inserted.estimated_duration_minutes, 2880);
  assert.equal(calls[0].name, 'submit_cash_task');
});

test('invalid helper duration fails before creating a task or dispatching', async () => {
  const { draftModule, draft, writes, calls } = setup('cash');
  draft.helperRequirements = { ...requirements, durationCount: Infinity };
  await assert.rejects(draftModule.submitDraft(draft), /valid positive duration/);
  assert.equal(writes.length, 0);
  assert.equal(calls.length, 0);
});

test('resuming a saved task with different helper choices cannot publish it', async () => {
  const existingTask = { id: 'task-existing', status: 'draft', version: 1, payment_method: 'cash', customer_budget_paise: 5000,
    instructions: JSON.stringify({ helperRequirements: { ...requirements, vehicle: 'none' }, notes: 'Keep me' }) };
  const { draftModule, draft, writes, calls } = setup('cash', null, existingTask);
  draft.helperRequirements = requirements;
  await assert.rejects(draftModule.submitDraft(draft), /different helper requirements/);
  assert.equal(writes.length, 0);
  assert.equal(calls.length, 0);
  assert.equal(JSON.parse(existingTask.instructions).notes, 'Keep me');
});

test('resuming matching requirements retains other saved instructions', async () => {
  const existingTask = { id: 'task-existing', status: 'requested', version: 1, payment_method: 'cash', customer_budget_paise: 5000,
    estimated_duration_minutes: 2880, instructions: JSON.stringify({ notes: 'Keep me', helperRequirements: requirements }) };
  const { draftModule, draft, writes, calls } = setup('cash', null, existingTask);
  draft.helperRequirements = requirements;
  assert.equal(await draftModule.submitDraft(draft), 'task-existing');
  assert.equal(writes.length, 0);
  assert.equal(calls.length, 0);
});


test('hours persist as integer minutes, including fractional hours', async () => {
  for (const [durationCount, minutes] of [[2, 120], [1.5, 90], [720, 43200]]) {
    const { draftModule, draft, writes } = setup('cash');
    draft.helperRequirements = { ...requirements, durationUnit: 'hours', durationCount };
    await draftModule.submitDraft(draft);
    assert.equal(writes.find(write => write.table === 'tasks').value.estimated_duration_minutes, minutes);
  }
});

test('a retry cannot publish inconsistent stored duration minutes', async () => {
  const existingTask = { id: 'task-existing', status: 'draft', version: 1, payment_method: 'cash', customer_budget_paise: 5000,
    instructions: JSON.stringify({ helperRequirements: requirements }), estimated_duration_minutes: 120 };
  const { draftModule, draft, writes, calls } = setup('cash', null, existingTask);
  draft.helperRequirements = requirements;
  await assert.rejects(draftModule.submitDraft(draft), /different duration/);
  assert.equal(writes.length, 0);
  assert.equal(calls.length, 0);
});

test('subminute durations fail before inserting rather than rounding the booking', async () => {
  const { draftModule, draft, writes } = setup('cash');
  draft.helperRequirements = { ...requirements, durationUnit: 'hours', durationCount: 0.001 };
  await assert.rejects(draftModule.submitDraft(draft), /whole number of minutes/);
  assert.equal(writes.length, 0);
});

test('manual pricing submits both payment methods after media with no inferred duration or budget', async () => {
  for (const method of ['cash', 'online']) {
    const { draftModule, draft, calls, writes } = setup(method);
    draft.pricingMode = 'admin_review';
    draft.budgetPaise = null;
    draft.helperRequirements = { ...requirements, vehicle: '3w', vehicleMode: 'driving_only', durationCount: null };
    draft.media = { id: 'brief', recorded: false };
    await draftModule.submitDraft(draft, async () => {
      assert.ok(writes.some(write => write.table === 'task_stops'));
      assert.equal(calls.length, 0);
      draft.media.recorded = true;
    });
    const row = writes[0].value;
    assert.equal(row.pricing_status, 'collecting');
    assert.equal(row.booking_mode, 'instant');
    assert.equal(row.customer_budget_paise, null);
    assert.equal(row.estimated_duration_minutes, null);
    assert.deepEqual(JSON.parse(row.instructions).helperRequirements, draft.helperRequirements);
    assert.deepEqual(calls.map(call => call.name), ['submit_manual_pricing']);
  }
});

for (const pricing_status of ['pending', 'question', 'offered', 'rejected']) test(`retry of a ${pricing_status} pricing draft never resubmits or dispatches`, async () => {
  const existingTask = { id: 'submitted', status: 'draft', pricing_status, payment_method: 'cash', customer_budget_paise: null };
  const { draftModule, draft, writes, calls } = setup('cash', null, existingTask);
  Object.assign(draft, { pricingMode: 'admin_review', budgetPaise: null });
  assert.equal(await draftModule.submitDraft(draft), existingTask.id);
  assert.equal(writes.length + calls.length, 0);
});

test('reopening a draft restores optional fields, vehicle mode, schedule and ordered stops', async () => {
  const { draftModule, draft } = setup('cash');
  Object.assign(draft, { pricingMode: 'admin_review', budgetPaise: null, timing: 'scheduled',
    scheduledFor: '2030-08-01T12:00:00Z', helperRequirements: { ...requirements, vehicleMode: 'with_vehicle', durationCount: null } });
  draft.points.push({ id: 'destination', label: 'Drop off', latitude: 13, longitude: 78 });
  await draftModule.saveDraft(draft);
  const restored = await draftModule.loadDraft(draft.key);
  assert.deepEqual(JSON.parse(JSON.stringify(restored)), draft);
});

test('submission writes exact ordered map pins and entrance labels to task_stops', async () => {
  const { draftModule, draft, writes } = setup('cash');
  draft.points = [
    { id: 'start', label: 'Side entrance', latitude: 11.0201234, longitude: 76.9415678 },
    { id: 'end', label: 'Loading bay', latitude: 11.0234567, longitude: 76.9478912 },
  ];
  await draftModule.submitDraft(draft);
  const stops = writes.filter(write => write.table === 'task_stops').map(write => write.value);
  for (const [index, point] of draft.points.entries()) {
    assert.equal(stops[index].sequence_no, index);
    assert.equal(stops[index].kind, index ? 'dropoff' : 'pickup');
    assert.equal(stops[index].latitude, point.latitude);
    assert.equal(stops[index].longitude, point.longitude);
    assert.equal(stops[index].address_snapshot.label, point.label);
  }
});


test('new approval booking needs no payment settings or up-front budget', async () => {
  const { draftModule, draft, writes, calls } = setup('cash', { code: '42501', message: 'Payment settings inaccessible' });
  delete draft.paymentMethod;
  draft.pricingMode = 'admin_review';
  draft.budgetPaise = null;
  assert.equal(await draftModule.submitDraft(draft), 'task-1');
  const task = writes.find(write => write.table === 'tasks').value;
  assert.equal(task.status, 'draft');
  assert.equal(task.pricing_status, 'collecting');
  assert.equal(task.payment_method, 'cash');
  assert.deepEqual(calls.map(call => call.name), ['submit_manual_pricing']);
});

test('approval booking uploads the voice brief before submitting to admin', async () => {
  const { draftModule, draft, calls } = setup('cash', { code: 'PGRST205' });
  draft.pricingMode = 'admin_review';
  draft.recordings = [{ id: 'voice-title', purpose: 'title', recorded: false }];
  await draftModule.submitDraft(draft, async () => {
    assert.equal(calls.length, 0);
    draft.recordings[0].recorded = true;
  });
  assert.deepEqual(calls.map(call => call.name), ['submit_manual_pricing']);
});

test('failed brief upload cannot submit a new booking for approval', async () => {
  const { draftModule, draft, calls } = setup('cash');
  draft.pricingMode = 'admin_review';
  draft.recordings = [{ id: 'voice-description', purpose: 'description', recorded: false }];
  await assert.rejects(draftModule.submitDraft(draft, async () => { throw new Error('Upload interrupted'); }), /Upload interrupted/);
  assert.equal(calls.length, 0);
});

test('QR-only published company instructions make manual online booking available', async () => {
  const { draftModule } = setup('online', null, null, { is_active: true, instructions: 'Scan company QR', upi_qr_path: 'company/11111111-2222-4333-8444-555555555555.png' });
  assert.equal(await draftModule.onlinePaymentAvailable(), true);
});
test('UPI admin-review booking preserves online selection without charging or confirming payment', async () => {
  const { draftModule, draft, writes, calls } = setup('online');
  draft.pricingMode = 'admin_review';
  draft.budgetPaise = null;
  await draftModule.submitDraft(draft);
  assert.equal(writes.find(write => write.table === 'tasks').value.payment_method, 'online');
  assert.deepEqual(calls.map(call => call.name), ['submit_manual_pricing']);
});

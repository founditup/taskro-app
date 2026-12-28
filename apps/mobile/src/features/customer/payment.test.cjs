const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

const source = fs.readFileSync(require.resolve('./payment.ts'), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const payment = {};
vm.runInNewContext(compiled, {
  exports: payment,
  require: () => ({}),
  URL,
  URLSearchParams,
  Date,
  Number,
  Set,
});

test('active admin settings expose only safe payment destinations', () => {
  const settings = payment.normalizeSettings({
    is_active: true, instructions: 'Pay after checking the task number.',
    payment_link: 'https://pay.example.com/task/1',
    upi_vpa: 'merchant@upi', upi_payee: 'Taskro',
  });
  assert.equal(settings.paymentUrl, 'https://pay.example.com/task/1');
  assert.equal(settings.upiVpa, 'merchant@upi');
  assert.match(settings.upiUri, /^upi:\/\/pay\?pa=merchant%40upi&pn=Taskro&cu=INR$/);
  assert.equal(payment.normalizeSettings({ is_active: false, instructions: 'Pay', payment_link: 'https://pay.example.com' }), null);
});

test('unsafe links and incomplete UPI details are not presented', () => {
  assert.equal(payment.normalizeSettings({ is_active: true, instructions: 'Pay', payment_link: 'javascript:alert(1)' }), null);
  assert.equal(payment.normalizeSettings({ is_active: true, instructions: 'Pay', payment_link: 'http://pay.example.com' }), null);
  assert.equal(payment.normalizeSettings({ is_active: true, instructions: 'Pay', upi_vpa: 'merchant@upi' }), null);
  assert.equal(payment.normalizeSettings({ is_active: true, instructions: 'Pay', upi_vpa: 'bad account', upi_payee: 'Taskro' }), null);
});

test('missing settings table is recognized without swallowing other failures', () => {
  assert.equal(payment.missingSettingsSchema({ code: '42P01' }), true);
  assert.equal(payment.missingSettingsSchema({ code: 'PGRST205' }), true);
  assert.equal(payment.missingSettingsSchema({ code: '42501' }), false);
});

test('only a captured payment for the same task is shown as paid', () => {
  const task = { id: 'task-1', payment_method: 'online', status: 'payment_pending' };
  const record = { task_id: 'task-1', kind: 'task_charge', status: 'created' };
  assert.match(payment.paymentVisibility(task, []), /Awaiting admin payment confirmation/);
  assert.equal(payment.isTaskPaid(task.id, [record]), false);
  assert.equal(payment.isTaskPaid(task.id, [{ ...record, status: 'authorized' }]), false);
  assert.equal(payment.isTaskPaid(task.id, [{ task_id: 'other-task', status: 'captured' }]), false);
  assert.equal(payment.isTaskPaid(task.id, [{ ...record, kind: 'tip', status: 'captured' }]), false);
  assert.equal(payment.isTaskPaid(task.id, [{ ...record, status: 'captured' }]), true);
  assert.match(payment.paymentVisibility(task, [{ ...record, status: 'captured' }]), /Paid.*approval is still pending/);
  assert.match(payment.paymentVisibility({ ...task, status: 'requested' }, [{ ...record, status: 'captured' }]), /Paid/);
  assert.match(payment.paymentVisibility({ ...task, status: 'requested' }, []), /No completed online payment/);
  assert.match(payment.paymentVisibility({ ...task, payment_method: 'cash', status: 'requested' }, [{ ...record, status: 'captured' }]), /Cash booking offer/);
});

test('customer payment history loads server payment rows without reading admin claims', async () => {
  const queried = [];
  const task = { id: 'task-1', payment_method: 'online', status: 'payment_pending' };
  const receipt = { id: 'payment-1', task_id: 'task-1', kind: 'task_charge', status: 'captured' };
  const client = {
    from(table) {
      queried.push(table);
      return {
        select() { return this; }, eq() { return this; }, neq() { return this; }, in() { return this; },
        order() { return this; }, limit() { return this; },
        then(resolve) { return Promise.resolve({ data: table === 'tasks' ? [task] : table === 'payments' ? [receipt] : null, error: null }).then(resolve); },
        async maybeSingle() { return { data: null, error: null }; },
      };
    },
  };
  const module = {};
  vm.runInNewContext(compiled, {
    exports: module,
    require(name) {
      if (name.includes('supabase')) return { requireSupabase: () => client };
      if (name === './live') return { userId: async () => 'customer-1', rows: async query => (await query).data };
      throw new Error(`Unexpected import: ${name}`);
    },
    URL, URLSearchParams, Date, Number, Set,
  });
  const result = await module.customerPayments();
  assert.equal(result.records[0].status, 'captured');
  assert.deepEqual(queried, ['tasks', 'payments', 'offline_payment_settings']);
});

const companyQrPath = 'company/11111111-2222-4333-8444-555555555555.png';
test('QR-only publication uses a validated company Storage path, never a supplied image URL', () => {
  const row = { is_active: true, instructions: 'Scan company QR', upi_qr_path: companyQrPath };
  assert.equal(payment.normalizeSettings(row).upiQrPath, companyQrPath);
  assert.equal(payment.normalizeSettings(row).upiQrUrl, null);
  assert.equal(payment.normalizeSettings({ ...row, is_active: false }), null);
  for (const path of ['https://evil.example/qr.png', '../qr.png', 'customer/qr.png', companyQrPath + '?override=true']) {
    assert.equal(payment.normalizeSettings({ ...row, upi_qr_path: path }), null);
  }
});

function qrClient(row, signedResult = { data: { signedUrl: 'https://storage.example/signed/company-qr' }, error: null }) {
  const calls = [];
  const client = {
    from(table) { return {
      select() { return this; }, eq() { return this; }, neq() { return this; }, in() { return this; },
      order() { return this; }, limit() { return this; },
      then(resolve) { return Promise.resolve({ data: table === 'tasks' ? [{ id: 'task-1', payment_method: 'online', status: 'payment_pending' }] : [], error: null }).then(resolve); },
      async maybeSingle() { return { data: row, error: null }; },
    }; },
    storage: { from(bucket) { return { async createSignedUrl(path, seconds) {
      calls.push({ bucket, path, seconds }); return signedResult;
    } }; } },
  };
  const exports = {};
  vm.runInNewContext(compiled, { exports, URL, URLSearchParams, require(name) {
    return name.includes('supabase') ? { requireSupabase: () => client } : { userId: async () => 'customer', rows: async query => (await query).data };
  } });
  return { exports, calls };
}
test('customers resolve only the published company QR using a short-lived signed URL', async () => {
  const { exports, calls } = qrClient({ is_active: true, instructions: 'Scan', upi_qr_path: companyQrPath });
  const result = await exports.customerPayments();
  assert.equal(result.settings.upiQrUrl, 'https://storage.example/signed/company-qr');
  assert.equal(result.records.length, 0);
  assert.equal(result.settingsError, '');
  assert.deepEqual(calls, [{ bucket: 'company-payment-qr', path: companyQrPath, seconds: 300 }]);
});
test('QR read failure leaves payment pending and exposes retry feedback', async () => {
  const { exports } = qrClient({ is_active: true, instructions: 'Scan', upi_qr_path: companyQrPath }, { data: null, error: { message: 'denied' } });
  const result = await exports.customerPayments();
  assert.equal(result.settings.upiQrUrl, null);
  assert.match(result.settingsError, /Refresh payment details/);
  assert.match(payment.paymentVisibility(result.tasks[0], result.records), /Awaiting admin payment confirmation/);
});
test('unpublished settings cannot produce a QR read request', async () => {
  const { exports, calls } = qrClient({ is_active: false, instructions: 'Scan', upi_qr_path: companyQrPath });
  assert.equal((await exports.customerPayments()).settings, null);
  assert.equal(calls.length, 0);
});

test('UPI payment uses the owned pending task amount and reference',()=>{
 const settings=payment.normalizeSettings({is_active:true,instructions:'Use company UPI',upi_vpa:'company@upi',upi_payee:'Taskro'});
 const task={id:'task-owned',task_number:'TK-123',payment_method:'online',status:'payment_pending',customer_budget_paise:27550};
 const uri=new URL(payment.taskUpiUri(settings,task));
 assert.equal(uri.searchParams.get('pa'),'company@upi');assert.equal(uri.searchParams.get('am'),'275.50');assert.equal(uri.searchParams.get('tr'),'task-owned');
 for(const patch of [{status:'draft'},{status:'completed'},{payment_method:'cash'},{customer_budget_paise:null},{customer_budget_paise:-100}]) assert.equal(payment.taskUpiUri(settings,{...task,...patch}),null);
 assert.equal(payment.taskUpiUri({...settings,upiUri:null},task),null);
});

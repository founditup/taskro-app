const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const compiled = ts.transpileModule(fs.readFileSync(`${__dirname}/../../../app/(customer)/wallet.tsx`, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
}).outputText;
const exportsForScreen = {};
const mocks = {
  react: {},
  'react-native': { Image: 'Image', StyleSheet: { create: x => x }, Text: 'Text', View: 'View', Pressable: 'Pressable' },
  'expo-router': {}, toqr: {},
  '../../src/features/customer/ui': { Body: 'Body', Button: 'Button', Card: 'Card' },
  '../../src/features/customer/theme': { colors: {}, radius: {} },
  '../../src/lib/supabase': {},
  '../../src/features/customer/live': { statusLabel: x => x, money: x => `INR ${x / 100}` },
  '../../src/features/customer/payment': {
    isTaskPaid: (id, records) => records.some(r => r.task_id === id && r.status === 'captured'),
    paymentVisibility: () => 'Awaiting admin payment confirmation',
  },
};
vm.runInNewContext(compiled + '\nexports.testPaymentCard = PaymentCard;', {
  exports: exportsForScreen,
  require: id => id === 'react/jsx-runtime' ? require(id) : mocks[id] ?? (() => { throw Error(id); })(),
});
function nodes(tree) {
  if (Array.isArray(tree)) return tree.flatMap(nodes);
  if (!tree || typeof tree !== 'object') return [tree];
  return [tree, ...nodes(tree.props?.children)];
}
const task = { id: 'task', payment_method: 'online', status: 'payment_pending', customer_budget_paise: 5000 };
const settings = { instructions: 'Use company receiving account', upiQrPath: 'company/qr.png', upiQrUrl: 'https://storage.example/signed/qr', upiVpa: 'company@upi', upiPayee: 'Company', upiUri: 'upi://pay?pa=company%40upi' };
function render(t = task, s = settings, records = []) {
  return nodes(exportsForScreen.testPaymentCard({ task: t, settings: s, records, onOpen() {} }));
}
test('uploaded company QR takes display priority and manual confirmation copy remains visible', () => {
  const tree = render();
  assert.ok(tree.some(n => n?.type?.name === 'CompanyPaymentQr' && n.props.url === settings.upiQrUrl));
  assert.equal(tree.some(n => n?.type?.name === 'UpiQr'), false);
  assert.match(tree.filter(n => typeof n === 'string').join(' '), /remains pending until the admin records your receipt/);
});
test('VPA-generated QR remains the fallback when no image is configured', () => {
  const tree = render(task, { ...settings, upiQrPath: null, upiQrUrl: null });
  assert.ok(tree.some(n => n?.type?.name === 'UpiQr'));
});
test('cash, paid, closed and invalid-amount tasks do not display a receiving QR', () => {
  for (const t of [{ ...task, payment_method: 'cash' }, { ...task, status: 'cancelled' }, { ...task, customer_budget_paise: null }]) {
    assert.equal(render(t).some(n => n?.type?.name === 'CompanyPaymentQr'), false);
  }
  assert.equal(render(task, settings, [{ task_id: 'task', status: 'captured', kind: 'task_charge' }]).some(n => n?.type?.name === 'CompanyPaymentQr'), false);
});

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

const exportsForReview = {};
const mocks = {
  '../../src/lib/useSafeBack': {},
  '@expo/vector-icons': { Ionicons: 'Icon' },
  react: {},
  'react-native': { StyleSheet: { create: value => value }, Text: 'Text', View: 'View' },
  'expo-router': {},
  '../../src/features/customer/ui': Object.fromEntries(['Body', 'Button', 'Card', 'Header', 'Screen'].map(name => [name, name])),
  '../../src/features/customer/live': { LoadState: 'LoadState', money: value => `₹${value / 100}` },
  '../../src/features/customer/helperRequirements': {},
  '../../src/features/customer/draft': {},
  '../../src/features/maps': { MapplsMap: 'MapplsMap' },
  '../../src/features/hero/quoteMedia': {},
  '../../src/features/customer/theme': { colors: {}, font: '' },
  '../../src/features/customer/taskMedia': { draftMedia: () => [] },
};
const compiled = ts.transpileModule(fs.readFileSync(`${__dirname}/../../../app/(customer)/review.tsx`, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
}).outputText;
vm.runInNewContext(compiled, { exports: exportsForReview, require: id => id === 'react/jsx-runtime' ? require(id) : mocks[id] ?? (() => { throw Error(id); })() });

function nodes(tree) {
  if (Array.isArray(tree)) return tree.flatMap(nodes);
  if (!tree || typeof tree !== 'object') return [tree];
  return [tree, ...nodes(tree.props?.children)];
}

test('approval review explains admin gate and submits without requesting payment', () => {
  let confirmed = false;
  const tree = exportsForReview.ReviewTaskView({
    result: { data: { title: 'Deliver groceries', categoryName: 'Shopping', description: 'Pick up items', points: [], budgetPaise: null, pricingMode: 'admin_review', paymentMethod: 'cash' }, loading: false, error: '', refresh: async () => {} },
    onConfirm: () => { confirmed = true; }, onBack() {}, replaceMedia() {}, clearMedia() {}, onViewTask() {},
  });
  const rendered = nodes(tree);
  const text = rendered.filter(value => typeof value === 'string').join(' ');
  assert.match(text, /admin for approval before TaskHeroes receive it/);
  assert.doesNotMatch(text, /Payment ·|payment link|payment verification|cash after/i);
  const button = rendered.find(value => value?.type === 'Button' && value.props.label === 'Submit for admin approval');
  assert.equal(button.props.disabled, false);
  button.props.onPress();
  assert.equal(confirmed, true);
});

const liveExports = {};
const liveCompiled = ts.transpileModule(fs.readFileSync(`${__dirname}/live.tsx`, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
}).outputText;
vm.runInNewContext(liveCompiled, { exports: liveExports, require: id => id === 'react/jsx-runtime' ? require(id) : id === './theme' ? { colors: {} } : {} });
test('customer task status distinguishes approval pending, rejected and terminal tasks', () => {
  assert.equal(liveExports.taskStatusLabel({ status: 'requested', approval_status: 'pending' }), 'Awaiting admin approval');
  assert.equal(liveExports.taskStatusLabel({ status: 'requested', approval_status: 'rejected' }), 'Admin declined this task');
  assert.equal(liveExports.taskStatusLabel({ status: 'draft', pricing_status: 'pending', approval_status: 'pending' }), 'Awaiting admin approval');
  assert.equal(liveExports.isSubmittedTask({ status: 'draft', approval_requested_at: '2030-01-01T00:00:00Z' }), true);
  assert.equal(liveExports.isSubmittedTask({ status: 'draft', approval_status: 'pending' }), false);
  assert.equal(liveExports.taskStatusLabel({ status: 'cancelled', approval_status: 'pending' }), 'cancelled');
  assert.equal(liveExports.taskStatusLabel({ status: 'draft', pricing_status: 'pending' }), 'Awaiting admin approval');
});

test('admin-review UPI selection is visible and explicitly manual without cash wording', () => {
  const tree = exportsForReview.ReviewTaskView({
    result: { data: { title: 'Task', points: [], pricingMode: 'admin_review', paymentMethod: 'online', budgetPaise: null }, loading: false, error: '', refresh: async () => {} },
    onConfirm() {}, onBack() {}, replaceMedia() {}, clearMedia() {}, onViewTask() {},
  });
  const text = nodes(tree).filter(value => typeof value === 'string').join(' ');
  assert.match(text, /UPI \(manual\)/);
  assert.match(text, /Admin verifies receipt manually/);
  assert.match(text, /does not charge you/);
  assert.doesNotMatch(text, /cash offer|cash after/i);
});

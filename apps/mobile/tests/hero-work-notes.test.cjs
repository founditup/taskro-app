/* global __dirname */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const feature = path.join(__dirname, '../src/features/hero/work-notes');
function load(name, modules = {}) {
  const exports = {};
  const source = ts.transpileModule(fs.readFileSync(path.join(feature, name), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  vm.runInNewContext(source, { exports, Date, require: id => {
    if (id === 'react/jsx-runtime') return require(id);
    if (id in modules) return modules[id];
    throw Error('Unexpected module: ' + id);
  } });
  return exports;
}
const model = load('model.ts');
const task = { assigned_hero_id: 'hero', status: 'accepted' };
const hero = { id: 'hero', role: 'hero', status: 'active' };
test('assigned active hero edits only after acceptance and during active work', () => {
  for (const status of model.WORK_NOTES_ACTIVE_STATUSES) assert.equal(model.canEditWorkNotes({ ...task, status }, hero), true);
  for (const status of ['assigned', 'requested', 'completed', 'cancelled', 'expired', 'disputed', 'refunded']) assert.equal(model.canEditWorkNotes({ ...task, status }, hero), false);
  for (const profile of [{ ...hero, id: 'other' }, { ...hero, role: 'admin' }, { ...hero, role: 'customer' }, { ...hero, status: 'suspended' }]) assert.equal(model.canEditWorkNotes(task, profile), false);
});
test('notes allow clearing, trim edges, reject NUL and enforce Unicode character limit', () => {
  assert.equal(model.normalizeWorkNotes('  Progress\nupdate  '), 'Progress\nupdate');
  assert.equal(model.normalizeWorkNotes('  '), '');
  assert.equal(model.normalizeWorkNotes('🙂'.repeat(4000)).length, 8000);
  assert.throws(() => model.normalizeWorkNotes('x'.repeat(4001)), /4000/);
  assert.throws(() => model.normalizeWorkNotes('a\0b'), /unsupported/);
});
function service(response) {
  const calls = [];
  const client = {
    from: table => { calls.push(['from', table]); return { select: columns => {
      calls.push(['select', columns]); return { eq: (key, value) => {
        calls.push(['eq', key, value]); return { maybeSingle: async () => response };
      } };
    } }; },
    rpc: async (name, args) => { calls.push(['rpc', name, args]); return response; },
  };
  return { api: load('service.ts', { '../../../lib/supabase': { requireSupabase: () => client }, './model': model }), calls };
}
test('reader queries only separate notes scoped to the task and handles no note', async () => {
  const { api, calls } = service({ data: null, error: null });
  assert.equal(await api.readHeroWorkNotes('task-1'), null);
  assert.deepEqual(calls.map(c => c.slice(0, 2)), [['from', 'task_hero_work_notes'], ['select', 'task_id,body,updated_by,updated_at,version'], ['eq', 'task_id']]);
  assert.equal(calls[2][2], 'task-1');
});
test('save uses versioned RPC and never sends a customer description or actor', async () => {
  const { api, calls } = service({ data: { body: 'Work', version: 2 }, error: null });
  assert.equal((await api.saveHeroWorkNotes('task-1', '  Work  ', 1)).version, 2);
  assert.equal(calls[0][1], 'save_task_hero_work_notes');
  assert.deepEqual(JSON.parse(JSON.stringify(calls[0][2])), { p_task_id: 'task-1', p_body: 'Work', p_expected_version: 1 });
});
test('stale save explains draft preservation and permission/read errors surface', async () => {
  await assert.rejects(service({ data: null, error: { code: '40001', message: 'conflict' } }).api.saveHeroWorkNotes('id', 'draft', 1), /draft is still here/);
  await assert.rejects(service({ data: null, error: { code: '42501', message: 'Not allowed' } }).api.saveHeroWorkNotes('id', 'draft', 1), /Not allowed/);
  await assert.rejects(service({ data: null, error: { message: 'Read failed' } }).api.readHeroWorkNotes('id'), /Read failed/);
  await assert.rejects(service({ data: null, error: null }).api.saveHeroWorkNotes('id', 'draft', 1), /not saved/);
});
function editor({ editable, fail = false } = {}) {
  let slots = [], cursor = 0, tree, calls = [], error = '';
  const state = { data: { note: { body: 'Original note', version: 7, updated_at: '2026-12-26T00:00:00Z' } }, loading: false, error: '', reload: async () => {} };
  const deps = {
    react: { useCallback: fn => fn, useState: initial => { const i = cursor++; if (!(i in slots)) slots[i] = initial; return [slots[i], value => { slots[i] = value; }]; } },
    'react-native': { Text: 'Text', TextInput: 'TextInput' },
    '../components/HeroUI': { Button: 'Button', Card: 'Card', SectionTitle: 'SectionTitle' },
    '../components/LiveUI': { ui: {}, ActionError: 'ActionError', useLive: () => state, useAction: () => ({ busy: false, error, run: async fn => { error = ''; try { await fn(); } catch (e) { error = e.message; } } }) },
    './model': model,
    './service': { readHeroWorkNotes: async () => state.data.note, saveHeroWorkNotes: async (...args) => { calls.push(args); if (fail) throw Error('Denied'); return state.data.note; } },
  };
  const component = load('HeroWorkNotes.tsx', deps).HeroWorkNotes;
  function render() { cursor = 0; tree = component({ taskId: 'task-1', ...(editable === undefined ? {} : { editable }) }); }
  function all(type) { const found = []; function walk(n) { if (Array.isArray(n)) return n.forEach(walk); if (!n || typeof n !== 'object') return; if (n.type === type) found.push(n); walk(n.props?.children); } walk(tree); return found; }
  render(); return { render, all, calls, refreshNote: () => { state.data.note = { ...state.data.note, body: 'Changed elsewhere', version: 8 }; }, button: label => all('Button').find(n => n.props.label === label) };
}
test('customer/admin reader defaults to read-only and never exposes save', () => {
  const host = editor();
  assert.equal(host.button('Edit work notes'), undefined);
  assert.equal(host.all('TextInput').length, 0);
  assert.equal(host.button('Save work notes'), undefined);
});
test('accepted hero can edit and saves version captured before background refresh', async () => {
  const host = editor({ editable: true });
  host.button('Edit work notes').props.onPress(); host.render();
  host.all('TextInput')[0].props.onChangeText('New task details'); host.render();
  host.refreshNote(); host.render();
  assert.equal(host.all('TextInput')[0].props.value, 'New task details');
  host.button('Save work notes').props.onPress(); await new Promise(resolve => setImmediate(resolve)); host.render();
  assert.deepEqual(host.calls, [['task-1', 'New task details', 7]]);
  assert.equal(host.all('TextInput').length, 0);
  assert.ok(host.all('Text').some(n => n.props.accessibilityLiveRegion === 'polite'));
});
test('failed save retains draft and cancel leaves persisted notes untouched', async () => {
  const host = editor({ editable: true, fail: true });
  host.button('Edit work notes').props.onPress(); host.render();
  host.all('TextInput')[0].props.onChangeText('Unsaved draft'); host.render();
  host.button('Save work notes').props.onPress(); await new Promise(resolve => setImmediate(resolve)); host.render();
  assert.equal(host.all('TextInput')[0].props.value, 'Unsaved draft');
  assert.equal(host.all('ActionError').at(-1).props.error, 'Denied');
  host.button('Cancel').props.onPress(); host.render();
  host.button('Edit work notes').props.onPress(); host.render();
  assert.equal(host.all('TextInput')[0].props.value, 'Original note');
  assert.equal(host.calls.length, 1);
});

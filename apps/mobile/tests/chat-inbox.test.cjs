const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const source = fs.readFileSync(require.resolve('../src/features/chat/inbox.ts'), 'utf8');
function setup({ role = 'customer', fail, active = true, pending = false } = {}) {
  const queries = [];
  const data = {
    hero_connections: [{ id: 'direct', status: pending ? 'pending' : 'accepted', customer_id: 'customer', hero_id: 'hero', created_at: '2026-10-01', direct_messages: [{ body: 'Latest reply', kind: 'text', created_at: '2026-10-29' }] }],
    conversations: [{ id: 'booked', task_id: 'task', created_at: '2026-10-02', closed_at: null, messages: [{ body: null, kind: 'voice', created_at: '2026-10-28' }] }, { id: 'unrelated', task_id: 'not-mine', created_at: '2026-10-29', messages: [] }],
    profiles: [{ id: role === 'hero' ? 'customer' : 'hero', full_name: 'Chat partner' }],
    tasks: [{ id: 'task', title: 'My booking', task_number: 'TK-TEST' }],
  };
  const db = { from(table) {
    const query = { table, calls: [] }; queries.push(query);
    const chain = {};
    for (const method of ['select', 'eq', 'is', 'in', 'order', 'limit']) chain[method] = (...args) => { query.calls.push([method, ...args]); return chain; };
    chain.then = (resolve, reject) => Promise.resolve({ data: data[table], error: fail === table ? { message: 'Access denied' } : null }).then(resolve, reject);
    return chain;
  } };
  const exports = {};
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, { exports, require(name) {
    if (name === '../../lib/supabase') return { requireSupabase: () => db };
    if (name === '../connections/data') return { viewer: async () => ({ id: role, status: active ? 'active' : 'suspended' }) };
    if (name === '../connections/privacy') return { containsPhoneNumber: value => /\d{10}/.test(value) };
    if (name === '../profile/people') return { taskChatPeople: async () => [] };
    throw new Error(name);
  } });
  return { ...exports, queries };
}
test('inbox merges connection and booked-task history, sorted by latest message', async () => {
  const api = setup(), result = await api.loadInbox('customer');
  assert.equal(result.length, 2);
  assert.equal(result[0].title, 'Chat partner'); assert.equal(result[0].preview, 'Latest reply');
  assert.equal(result[1].type, 'task'); assert.equal(result[1].preview, 'Voice message');
  assert.ok(api.queries.find(q => q.table === 'hero_connections').calls.some(c => c[0] === 'eq' && c[1] === 'customer_id' && c[2] === 'customer'));
});
test('TaskHero inbox scopes task and connection reads to that hero', async () => {
  const api = setup({ role: 'hero' }); await api.loadInbox('hero');
  assert.ok(api.queries.find(q => q.table === 'hero_connections').calls.some(c => c[0] === 'eq' && c[1] === 'hero_id' && c[2] === 'hero'));
  assert.ok(api.queries.find(q => q.table === 'tasks').calls.some(c => c[0] === 'eq' && c[1] === 'assigned_hero_id' && c[2] === 'hero'));
});
test('a failed history read is reported instead of claiming there are no chats', async () => {
  await assert.rejects(setup({ fail: 'conversations' }).loadInbox('customer'), /Access denied/);
  const api = setup({ active: false }); await assert.rejects(api.loadInbox('customer'), /active account/); assert.equal(api.queries.length, 0);
});
test('inbox media labels and phone redaction work without exposing attachment URLs', () => {
  const api = setup();
  assert.equal(api.previewMessage({ body: null, kind: 'video' }), 'Video');
  assert.equal(api.previewMessage({ body: null, kind: 'image' }), 'Photo');
  assert.equal(api.previewMessage({ body: 'Call 9876543210', kind: 'text' }).includes('9876543210'), false);
});

test('pending enquiries appear in both inboxes without claiming chat is accepted', async () => {
  for (const role of ['customer', 'hero']) {
    const api = setup({role, pending:true});
    const enquiry = (await api.loadInbox(role)).find(item => item.id === 'direct');
    assert.equal(enquiry.pending, true);
    assert.match(enquiry.subtitle, /awaiting acceptance/);
    assert.match(enquiry.preview, role === 'hero' ? /review and accept/ : /Request sent/);
    assert.doesNotMatch(enquiry.preview, /Latest reply/);
    const query = api.queries.find(q => q.table === 'hero_connections');
    assert.ok(query.calls.some(c => c[0] === 'in' && c[1] === 'status' && Array.from(c[2]).join(',') === 'pending,accepted'));
  }
});

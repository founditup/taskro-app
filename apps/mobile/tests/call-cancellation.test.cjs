const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
test('late microphone permission after hang-up cannot end a newer call', async () => {
  const captures = [], calls = new Map(), api = {};
  const room = { on() { return this; }, subscribe(callback) { callback('SUBSCRIBED'); return this; }, track: async () => {}, send: async () => 'ok' };
  const db = { auth: { getSession: async () => ({ data: { session: { access_token: 'test' } }, error: null }) }, realtime: { setAuth: async () => {} }, channel: () => room, removeChannel: async () => {} };
  const source = fs.readFileSync(require.resolve('../src/features/connections/peer.ts'), 'utf8');
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, { exports: api, crypto, RTCPeerConnection: class {}, setTimeout: () => 1, clearTimeout() {}, setInterval: () => 1, clearInterval() {}, require(name) {
    if (name === '../../lib/supabase') return { requireSupabase: () => db };
    if (name === '../calls/directRtc') return { captureCallMedia: () => new Promise(resolve => captures.push(resolve)) };
    if (name === '../calls/connectionSignaling') return {
      pendingConnectionCalls: async () => [], readConnectionCall: async id => calls.get(id),
      createConnectionCall: async () => { const record = { id: crypto.randomUUID(), status: 'ringing', kind: 'voice', caller_id: 'customer', created_at: new Date().toISOString() }; calls.set(record.id, record); return record; },
      finishConnectionCall: async id => { calls.get(id).status = 'ended'; },
    };
    throw new Error(name);
  } });
  const engine = new api.ConnectionPeer('connection', 'customer', 'hero', { ready() {}, status() {}, error() {}, call() {}, streams() {} });
  await engine.join();
  const first = engine.startCall('voice'); await new Promise(resolve => setImmediate(resolve));
  engine.stopCall();
  const second = engine.startCall('voice'); await new Promise(resolve => setImmediate(resolve));
  const currentId = [...calls.keys()][1]; let stoppedOld = false;
  captures[0]({ getTracks: () => [{ stop() { stoppedOld = true; } }] });
  await assert.rejects(first, /ended before media access/);
  assert.equal(stoppedOld, true); assert.equal(calls.get(currentId).status, 'ringing');
  await assert.rejects(engine.startCall('voice'), /already in progress/);
  engine.dispose(); captures[1]({ getTracks: () => [{ stop() {} }] });
  await assert.rejects(second, /ended before media access/);
});

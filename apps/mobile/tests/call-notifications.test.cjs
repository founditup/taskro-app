const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const api = {};
const source = fs.readFileSync(require.resolve('../src/features/notifications/NotificationPanel.tsx'), 'utf8');
vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.React } }).outputText, { exports: api, require: name => name === '../calls/signaling' ? { isUuid: value => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value) } : {} });
const connection = '548a6c67-da3c-44ba-96c9-5bf69424814b', call = '1a3475b7-0d12-424d-bd02-96579bf5af07';
test('connection call notifications open the matching chat for each account role', () => {
  const data = { connection_id: connection, connection_call_id: call, kind: 'video' };
  assert.equal(api.notificationHref(data, false), `/(customer)/direct-chat?connection=${connection}`);
  assert.equal(api.notificationHref(data, true), `/hero/direct-chat?connection=${connection}`);
  assert.equal(api.notificationHref({ call_id: call }, false), `/call?callId=${call}`);
});
test('notification destinations reject invalid IDs and external links', () => {
  assert.equal(api.notificationHref({ connection_id: 'javascript:alert(1)', call_id: 'https://example.com' }, false), null);
  assert.equal(api.notificationHref({ task_id: '../admin' }, true), null);
  assert.equal(api.notificationHref(null, true), null);
});

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const features = path.resolve(__dirname, '../src/features');
function source(relative) {
  const filename = path.join(features, relative);
  return ts.createSourceFile(filename, fs.readFileSync(filename, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
}
function nodes(root, predicate) {
  const found = [];
  function visit(node) { if (predicate(node)) found.push(node); ts.forEachChild(node, visit); }
  visit(root);
  return found;
}
function opening(node) { return ts.isJsxElement(node) ? node.openingElement : node; }
function elements(root, name) {
  return nodes(root, node => (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) && opening(node).tagName.getText() === name);
}
function attribute(node, name) {
  return opening(node).attributes.properties.find(item => ts.isJsxAttribute(item) && item.name.getText() === name);
}
function value(attr) {
  if (!attr) return undefined;
  if (!attr.initializer) return true;
  if (ts.isStringLiteral(attr.initializer)) return attr.initializer.text;
  const expression = attr.initializer.expression;
  if (expression?.kind === ts.SyntaxKind.FalseKeyword) return false;
  if (expression?.kind === ts.SyntaxKind.TrueKeyword) return true;
  return expression && ts.isStringLiteral(expression) ? expression.text : undefined;
}
function fullscreenSource() {
  // The component may live beside either its call UI or its conversation owner.
  const matches = fs.readdirSync(features, { recursive: true }).filter(file => path.basename(file) === 'FullscreenConnectionCall.tsx');
  assert.equal(matches.length, 1, 'Provide one shared FullscreenConnectionCall component');
  return source(matches[0]);
}

test('connection calls use an accessible, opaque full-screen Modal', () => {
  const file = fullscreenSource();
  const modal = elements(file, 'Modal').find(node =>
    value(attribute(node, 'accessibilityLabel')) === 'Taskro call screen' ||
    nodes(node, child => (ts.isJsxOpeningElement(child) || ts.isJsxSelfClosingElement(child)) && value(attribute(child, 'aria-label')) === 'Taskro call screen' && value(attribute(child, 'role')) === 'dialog').length > 0);
  assert.ok(modal, 'The call Modal must expose the Taskro call screen accessibility label');
  assert.ok(!attribute(modal, 'transparent') || value(attribute(modal, 'transparent')) === false, 'The call screen must cover the conversation');
  const presentation = attribute(modal, 'presentationStyle');
  assert.ok(presentation && value(presentation) === 'fullScreen', 'Use fullScreen presentation rather than a sheet');
  assert.ok(attribute(modal, 'onRequestClose'), 'Android back must have an explicit call-screen close handler');
});

test('PeerConversation delegates call presentation to FullscreenConnectionCall', () => {
  const file = source('connections/PeerConversation.tsx');
  const imports = nodes(file, ts.isImportDeclaration).filter(node => node.moduleSpecifier.text.endsWith('/FullscreenConnectionCall'));
  assert.equal(imports.length, 1, 'Import the shared full-screen call component');
  assert.equal(elements(file, 'FullscreenConnectionCall').length, 1, 'Mount one shared call screen');
  assert.equal(elements(file, 'CallPulse').length, 0, 'Remove the former inline call presentation from the conversation');
});

function answerHandler() {
  const file = source('calls/IncomingCalls.tsx');
  const button = elements(file, 'Pressable').find(node => /answer/i.test(String(value(attribute(node, 'accessibilityLabel')) || '')));
  assert.ok(button, 'Incoming calls need an accessible Answer action');
  const handler = attribute(button, 'onPress')?.initializer?.expression;
  assert.ok(handler && (ts.isArrowFunction(handler) || ts.isFunctionExpression(handler)), 'Keep the Answer intent executable without mounting the app');
  return ts.transpileModule(`const answer = ${handler.getText(file)};`, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText;
}
const connection = '548a6c67-da3c-44ba-96c9-5bf69424814b';
const call = '1a3475b7-0d12-424d-bd02-96579bf5af07';
function pressAnswer(invite, role) {
  const events = [];
  const context = { invite, profile: { role }, unlock: async () => {}, dismiss: () => events.push('dismiss'), router: { push: href => events.push(href) } };
  vm.runInNewContext(`${answerHandler()}\nanswer();`, context);
  return events;
}
function destination(events) {
  assert.equal(events.filter(event => event === 'dismiss').length, 1, 'Consume the incoming invite once');
  const routes = events.filter(event => event !== 'dismiss');
  assert.equal(routes.length, 1, 'Answer must navigate exactly once');
  const href = routes[0];
  if (typeof href === 'string') return new URL(href, 'https://taskro.test');
  const url = new URL(href.pathname, 'https://taskro.test');
  for (const [key, entry] of Object.entries(href.params || {})) url.searchParams.set(key, String(entry));
  return url;
}
for (const role of ['customer', 'hero']) {
  test(`Answer routes a ${role} connection call with its specific answerCall intent`, () => {
    const url = destination(pressAnswer({ id: call, connection, kind: 'video' }, role));
    assert.equal(url.pathname, role === 'hero' ? '/hero/direct-chat' : '/(customer)/direct-chat');
    assert.equal(url.searchParams.get('connection'), connection);
    assert.equal(url.searchParams.get('answerCall'), call, 'Carry the exact ringing call ID to avoid answering a different call');
    assert.equal(url.searchParams.has('answer'), false);
  });
  test(`Answer routes a ${role} task call with answer=1`, () => {
    const url = destination(pressAnswer({ id: call, kind: 'voice' }, role));
    assert.equal(url.pathname, '/call');
    assert.equal(url.searchParams.get('callId'), call);
    assert.equal(url.searchParams.get('answer'), '1');
    assert.equal(url.searchParams.has('answerCall'), false);
  });
}
test('a stale Answer handler cannot navigate after its invite disappears', () => {
  assert.deepEqual(pressAnswer(null, 'customer'), []);
});

// Evaluate the actual visibility expression, rather than duplicating its logic.
test('the full-screen call is hidden when idle and shown throughout every live phase', () => {
  const file = fullscreenSource();
  const modal = elements(file, 'Modal')[0];
  assert.ok(modal, 'A full-screen Modal is required');
  let expression = attribute(modal, 'visible')?.initializer?.expression;
  assert.ok(expression, 'Modal visibility must be controlled by call state');
  if (ts.isIdentifier(expression)) {
    const declaration = nodes(file, ts.isVariableDeclaration).find(node => node.name.getText() === expression.text);
    assert.ok(declaration?.initializer, 'Resolve the Modal visibility predicate');
    expression = declaration.initializer;
  }
  const code = ts.transpileModule(`(${expression.getText(file)})`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
  for (const phase of ['idle', 'incoming', 'outgoing', 'connecting', 'connected']) {
    assert.equal(vm.runInNewContext(code, { props: { phase }, phase, call: phase }), phase !== 'idle', `Unexpected visibility for ${phase}`);
  }
});

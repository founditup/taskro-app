const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const source = fs.readFileSync(require.resolve('../src/features/chat/attachments.ts'), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const attachments = {};
vm.runInNewContext(compiled, { exports: attachments, require: name => {
  if (name === 'react-native') return { Platform: { OS: 'web' } };
  if (name === 'expo-document-picker' || name === 'expo-file-system') return {};
  if (name === '../../lib/supabase') return {};
  throw new Error(`Unexpected dependency: ${name}`);
} });

test('audio MIME aliases and codec parameters normalize to allowed Storage types', () => {
  assert.equal(attachments.attachmentFormat('audio/x-m4a', 100).mime, 'audio/mp4');
  assert.equal(attachments.attachmentFormat('audio/x-wav', 100).mime, 'audio/wav');
  assert.equal(attachments.attachmentFormat('audio/ogg; codecs=opus', 100).mime, 'audio/ogg');
});
test('executable image formats, empty files, and oversized files are rejected', () => {
  for (const mime of ['image/svg+xml', 'text/html', 'application/javascript', 'application/pdf']) assert.throws(() => attachments.attachmentFormat(mime, 100));
  for (const size of [0, -1, NaN, 10485761]) assert.throws(() => attachments.attachmentFormat('image/png', size));
  assert.equal(attachments.attachmentFormat('image/png', 10485760).kind, 'image');
});
test('photo content must match its declared format', () => {
  const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.doesNotThrow(() => attachments.validateImageBytes(png, 'image/png'));
  assert.throws(() => attachments.validateImageBytes(png, 'image/jpeg'));
  assert.throws(() => attachments.validateImageBytes(new TextEncoder().encode('<svg></svg>'), 'image/png'));
});
test('video files remain distinct from audio with the same container extension', () => {
  assert.equal(attachments.attachmentFormat('video/webm', 100).kind, 'video');
  assert.equal(attachments.attachmentFormat('audio/webm', 100).kind, 'voice');
  assert.equal(attachments.attachmentFormat('video/mp4', 100).extension, 'mp4');
  assert.throws(() => attachments.attachmentFormat('video/quicktime', 100));
});

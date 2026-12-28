const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
function moduleAt(name, mocks = {}, globals = {}) {
  const exports = {};
  const code = ts.transpileModule(fs.readFileSync(`${__dirname}/${name}.ts`, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  vm.runInNewContext(code, { exports, require: id => { if (id in mocks) return mocks[id]; throw new Error(`Unexpected import ${id}`); }, ...globals });
  return exports;
}
const schedule = moduleAt('bookingSchedule');
test('IST conversion is independent of host timezone, including midnight rollover', () => {
  assert.equal(schedule.scheduledIST('2030-01-01T00:15', 0), '2029-12-31T18:45:00.000Z');
  assert.equal(schedule.istInputValue(Date.parse('2029-12-31T18:45:00Z')), '2030-01-01T00:15');
});
test('schedule rejects past, equal, impossible and incomplete dates', () => {
  const now = Date.parse('2030-01-01T00:00:00Z');
  for (const value of ['2030-01-01T05:30', '2029-12-31T23:59', '2030-02-30T12:00', '2030-01-01T24:00', '2030-13-01T12:00', '', '2030-1-01T12:00']) assert.throws(() => schedule.scheduledIST(value, now));
  assert.equal(schedule.scheduledIST('2032-02-29T12:00', now), '2032-02-29T06:30:00.000Z');
});
function mediaSetup(platform = 'web') {
  const files = new Map(), objects = new Map(), rows = new Map(), writes = [], saves = [], copies = [];
  let failId;
  const client = {
    from: () => {
      let id;
      return { select() { return this; }, eq(key, value) { if (key === 'id') id = value; return this; }, async maybeSingle() { return { data: rows.get(id) ?? null, error: null }; }, async insert(row) { if (row.id === failId) return { error: { message: 'metadata failure' } }; rows.set(row.id, row); return { error: null }; } };
    },
    storage: { from: () => ({ async upload(path, bytes) { objects.set(path, bytes); writes.push(path); return { error: null }; }, async remove(paths) { paths.forEach(path => objects.delete(path)); return { error: null }; } }) },
  };
  class NativeFile {
    constructor(...parts) { this.uri = parts.join('/'); }
    copy(target) { copies.push(target.uri); }
    async arrayBuffer() { return new Uint8Array([1, 2, 3]).buffer; }
  }
  const mocks = {
    'expo-document-picker': {}, 'react-native': { Platform: { OS: platform } },
    'expo-file-system': { File: NativeFile, Paths: { document: 'documents' } },
    './bookingFiles': { async bookingFile(id, file) { if (file) files.set(id, file); return files.get(id); }, async deleteBookingFile(id) { files.delete(id); } },
    '../../lib/supabase': { requireSupabase: () => client }, './live': { userId: async () => 'owner', uuid: () => 'uuid' }, './draft': { saveDraft: async draft => saves.push(JSON.stringify(draft)) },
  };
  const open = () => moduleAt('taskMedia', mocks, { URL: { createObjectURL: file => `blob:restored-${file.name}` } });
  return { open, files, objects, rows, writes, saves, copies, fail: id => { failId = id; } };
}
function voice(id) {
  const file = { name: `${id}.webm`, size: 3, async arrayBuffer() { return new Uint8Array([1, 2, 3]).buffer; } };
  return { id, mime: 'audio/webm', asset: { uri: `blob:${id}`, size: 3, file } };
}
test('both real audio files survive a fresh module/reload and upload once alongside legacy media', async () => {
  const setup = mediaSetup();
  let media = setup.open();
  const draft = { owner: 'owner', taskId: 'task', recordings: [await media.recordingTaskMedia(voice('a'), 'title'), await media.recordingTaskMedia(voice('b'), 'description')] };
  draft.media = await media.recordingTaskMedia(voice('legacy'), 'title');
  delete draft.media.purpose;
  // JSON has no File; a fresh module has no transient in-memory cache.
  const restored = JSON.parse(JSON.stringify(draft));
  media = setup.open();
  assert.equal(media.mediaFileAvailable(restored.recordings[0]), false);
  await media.restoreTaskMedia(restored);
  assert.equal(media.mediaFileAvailable(restored.recordings[0]), true);
  await media.uploadTaskMedia(restored, 'task');
  assert.equal(setup.rows.size, 3);
  assert.deepEqual([...setup.objects.keys()], ['owner/task/legacy.webm', 'owner/task/a-title.webm', 'owner/task/b-description.webm']);
  assert.deepEqual([...new Uint8Array([...setup.objects.values()][0])], [1, 2, 3]);
  assert.ok(restored.recordings.every(item => item.recorded));
  await media.uploadTaskMedia(restored, 'task');
  assert.equal(setup.writes.length, 3);
  assert.equal(media.draftMedia({ media: { id: 'old' } })[0].id, 'old');
});
test('partial metadata failure resumes without reuploading the successful file or losing the second', async () => {
  const setup = mediaSetup(), media = setup.open();
  const draft = { owner: 'owner', taskId: 'task', recordings: [await media.recordingTaskMedia(voice('a'), 'title'), await media.recordingTaskMedia(voice('b'), 'description')] };
  setup.fail('b');
  await assert.rejects(media.uploadTaskMedia(draft, 'task'), /metadata failure/);
  assert.equal(draft.recordings[0].recorded, true);
  assert.equal(draft.recordings[1].uploaded, true);
  setup.fail(undefined);
  await media.uploadTaskMedia(draft, 'task');
  assert.equal(setup.rows.size, 2);
  assert.equal(setup.writes.length, 2);
});
test('native recordings are copied out of recorder cache into document storage', async () => {
  const setup = mediaSetup('ios'), media = setup.open();
  const recorded = await media.recordingTaskMedia(voice('a'), 'title');
  assert.equal(recorded.uri, 'documents/booking-a.webm');
  assert.deepEqual(setup.copies, ['documents/booking-a.webm']);
});

test('recordings reject missing bytes and uploads reject a changed owner', async () => {
  const setup = mediaSetup(), media = setup.open();
  const empty = voice('empty'); empty.asset.size = 0;
  await assert.rejects(media.recordingTaskMedia(empty, 'title'), /nonempty/);
  const note = voice('missing'); delete note.asset.file;
  await assert.rejects(media.recordingTaskMedia(note, 'description'), /file unavailable/);
  const recording = await media.recordingTaskMedia(voice('valid'), 'title');
  await assert.rejects(media.uploadTaskMedia({ owner: 'someone-else', taskId: 'task', recordings: [recording] }, 'task'), /does not belong/);
  assert.equal(setup.writes.length, 0);
});
test('clearing one recording preserves the other and legacy attachment', async () => {
  const setup = mediaSetup(), media = setup.open();
  const draft = { owner: 'owner', taskId: 'task', media: { id: 'legacy' }, recordings: [await media.recordingTaskMedia(voice('a'), 'title'), await media.recordingTaskMedia(voice('b'), 'description')] };
  await media.clearTaskMedia(draft, 'a');
  assert.equal(draft.media.id, 'legacy');
  assert.equal(draft.recordings.length, 1);
  assert.equal(draft.recordings[0].purpose, 'description');
  assert.equal(setup.files.has('a'), false);
  assert.equal(setup.files.has('b'), true);
});

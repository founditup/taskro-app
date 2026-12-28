import { readFile } from 'node:fs/promises';
import { createClient } from '@supabase/supabase-js';
import assert from 'node:assert/strict';
const accounts = await readFile(new URL('../outputs/taskro-accounts-2026-10-11.txt', import.meta.url), 'utf8');
const env = Object.fromEntries((await readFile(new URL('../apps/mobile/.env.local', import.meta.url), 'utf8')).split(/\r?\n/).filter(line => /^[A-Z_]+=/.test(line)).map(line => { const i = line.indexOf('='); return [line.slice(0, i), line.slice(i + 1).replace(/^['"]|['"]$/g, '')]; }));
const fixture = JSON.parse(await readFile(new URL('../outputs/services-p2p-2026-10-29/connection.json', import.meta.url), 'utf8'));
const clients = [], calls = [];
async function login(label) {
  const match = accounts.match(new RegExp(`(?:^|\n)${label}\nLogin: ([^\n]+)\nPassword: ([^\n]+)`)); assert.ok(match);
  const db = createClient(env.EXPO_PUBLIC_SUPABASE_URL, env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } }); clients.push(db);
  const signed = await db.auth.signInWithPassword({ email: match[1], password: match[2] }); assert.equal(signed.error, null); return db;
}
try {
  const customer = await login('Customer'), hero = await login('TaskHero'), outsider = await login('Super admin');
  const created = await customer.rpc('start_connection_call', { p_connection_id: fixture.id, p_kind: 'voice', p_session: crypto.randomUUID() }); assert.equal(created.error, null); const id = created.data; calls.push({ db: customer, id });
  const notice = await hero.from('notifications').select('id,title,read_at,data').contains('data', { connection_call_id: id }).single();
  assert.equal(notice.error, null); assert.equal(notice.data.title, 'Incoming voice call'); assert.equal(notice.data.data.connection_id, fixture.id);
  const invalidAvatar = await customer.from('profiles').update({ avatar_path: `${fixture.heroId}/${crypto.randomUUID()}.png` }).eq('id', fixture.customerId); assert.ok(invalidAvatar.error);
  assert.equal((await hero.from('connection_calls').select('id').eq('id', id).single()).error, null);
  assert.equal((await outsider.from('connection_calls').select('id').eq('id', id)).data.length, 0);
  assert.ok((await outsider.rpc('start_connection_call', { p_connection_id: fixture.id, p_kind: 'voice', p_session: crypto.randomUUID() })).error);
  assert.ok((await customer.from('connection_calls').update({ status: 'active', answer_session: crypto.randomUUID() }).eq('id', id)).error);
  assert.ok((await customer.from('connection_calls').update({ kind: 'video', status: 'ended' }).eq('id', id)).error);
  const session = crypto.randomUUID();
  assert.equal((await hero.from('connection_calls').update({ status: 'active', answer_session: session }).eq('id', id).select('id').single()).error, null);
  const answeredNotice = await hero.from('notifications').select('title,read_at').eq('id', notice.data.id).single(); assert.equal(answeredNotice.data.title, 'Voice call answered'); assert.ok(answeredNotice.data.read_at);
  assert.ok((await hero.from('connection_calls').update({ status: 'active', answer_session: crypto.randomUUID() }).eq('id', id)).error);
  assert.equal((await customer.from('connection_calls').update({ status: 'ended' }).eq('id', id)).error, null);
  const ended = await hero.from('connection_calls').select('ended_at,answer_session').eq('id', id).single(); assert.ok(ended.data.ended_at); assert.equal(ended.data.answer_session, session);
  const second = await hero.rpc('start_connection_call', { p_connection_id: fixture.id, p_kind: 'video', p_session: crypto.randomUUID() }); assert.equal(second.error, null); calls.push({ db: hero, id: second.data });
  assert.equal((await customer.from('connection_calls').update({ status: 'declined' }).eq('id', second.data)).error, null);
  const declinedNotice = await customer.from('notifications').select('title').contains('data', { connection_call_id: second.data }).single(); assert.equal(declinedNotice.data.title, 'Video call declined');
  console.log('PASS participant-only calls; device answer locking; call notification creation/status; foreign avatar rejected; end/decline work in both directions');
} finally {
  for (const { db, id } of calls) await db.from('connection_calls').update({ status: 'ended' }).eq('id', id).in('status', ['ringing','active']);
  await Promise.all(clients.map(db => db.auth.signOut({ scope: 'local' })));
}

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';
const root = resolve(import.meta.dirname, '..');
const accounts = await readFile(resolve(root, 'outputs/taskro-accounts-2026-10-11.txt'), 'utf8');
const env = Object.fromEntries((await readFile(resolve(root, 'apps/mobile/.env.local'), 'utf8')).split(/\r?\n/).filter(line => /^[A-Z_]+=/.test(line)).map(line => { const i = line.indexOf('='); return [line.slice(0, i), line.slice(i + 1).replace(/^['"]|['"]$/g, '')]; }));
async function login(label) {
  const values = accounts.match(new RegExp(`(?:^|\n)${label}\nLogin: ([^\n]+)\nPassword: ([^\n]+)`));
  assert.ok(values);
  const db = createClient(env.EXPO_PUBLIC_SUPABASE_URL, env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const signed = await db.auth.signInWithPassword({ email: values[1], password: values[2] }); assert.equal(signed.error, null);
  await db.realtime.setAuth(signed.data.session.access_token);
  return { db, id: signed.data.user.id };
}
const customer = await login('Customer'), hero = await login('TaskHero'), outsider = await login('Super admin');
const clients = [customer, hero, outsider];
try {
  let read = await customer.db.from('hero_connections').select('id,status').eq('customer_id', customer.id).eq('hero_id', hero.id).maybeSingle(); assert.equal(read.error, null);
  if (!read.data) {
    const created = await customer.db.from('hero_connections').insert({ customer_id: customer.id, hero_id: hero.id, requested_by: customer.id, status: 'pending' }).select('id,status').single();
    assert.equal(created.error, null); read = created;
    console.log('PASS real connection request from demo customer to demo TaskHero');
  }
  const connection = read.data;
  assert.ok(connection.status === 'pending' || connection.status === 'accepted', 'Existing connection is closed; do not overwrite a block/decline.');
  if (connection.status === 'pending') {
    const accepted = await hero.db.from('hero_connections').update({ status: 'accepted' }).eq('id', connection.id).eq('status', 'pending').select('id').single();
    assert.equal(accepted.error, null); console.log('PASS TaskHero accepts demo customer request');
  }
  async function join(viewer, suffix = connection.id) {
    const room = viewer.db.channel(`connection-room:${suffix}`, { config: { private: true } });
    const state = await new Promise(resolve => {
      const timer = setTimeout(() => resolve('timeout'), 15000);
      room.subscribe(status => { if (['SUBSCRIBED', 'CHANNEL_ERROR', 'TIMED_OUT'].includes(status)) { clearTimeout(timer); resolve(status); } });
    });
    await viewer.db.removeChannel(room); return state;
  }
  assert.equal(await join(customer), 'SUBSCRIBED');
  assert.equal(await join(hero), 'SUBSCRIBED');
  assert.notEqual(await join(outsider), 'SUBSCRIBED');
  assert.notEqual(await join(customer, crypto.randomUUID()), 'SUBSCRIBED');
  console.log('PASS private room allows accepted participants and denies nonparticipant admin / nonexistent room');
  const messageId = crypto.randomUUID();
  const attempted = await customer.db.from('direct_messages').insert({ id: messageId, connection_id: connection.id, sender_id: customer.id, body: 'Chat delivery test — ready to help with your task.', client_message_id: messageId });
  assert.equal(attempted.error, null);
  const delivered = await hero.db.from('direct_messages').select('id,body').eq('id', messageId).single();
  assert.equal(delivered.error, null); assert.equal(delivered.data.id, messageId);
  const denied = await outsider.db.from('direct_messages').insert({ connection_id: connection.id, sender_id: outsider.id, body: 'Unauthorized message', client_message_id: crypto.randomUUID() });
  assert.ok(denied.error);
  const phone = await customer.db.from('direct_messages').insert({ connection_id: connection.id, sender_id: customer.id, body: 'Call 9876543210', client_message_id: crypto.randomUUID() });
  assert.ok(phone.error);
  const history = await customer.db.from('direct_messages').select('id', { count: 'exact', head: true }).eq('connection_id', connection.id);
  assert.equal(history.error, null); assert.ok(history.count > 0);
  await mkdir(resolve(root, 'outputs/services-p2p-2026-10-29'), { recursive: true });
  await writeFile(resolve(root, 'outputs/services-p2p-2026-10-29/connection.json'), JSON.stringify({ id: connection.id, customerId: customer.id, heroId: hero.id, databaseMessages: history.count, privateAccessVerified: true }, null, 2));
  console.log('PASS saved message delivered; unauthorized sender and phone-number sharing denied');
} finally {
  await Promise.all(clients.map(async viewer => { await viewer.db.removeAllChannels(); await viewer.db.auth.signOut({ scope: 'local' }); }));
}

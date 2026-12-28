import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';
const root = resolve(import.meta.dirname, '..');
const env = Object.fromEntries((await readFile(resolve(root, 'apps/mobile/.env.local'), 'utf8')).split(/\r?\n/).filter(line => /^[A-Z_]+=/.test(line)).map(line => { const i = line.indexOf('='); return [line.slice(0, i), line.slice(i + 1).replace(/^['"]|['"]$/g, '')]; }));
const account = (await readFile(resolve(root, 'outputs/taskro-accounts-2026-10-11.txt'), 'utf8')).match(/(?:^|\n)Super admin\nLogin: ([^\n]+)\nPassword: ([^\n]+)/);
assert.ok(account);
const client = createClient(env.EXPO_PUBLIC_SUPABASE_URL, env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } });
const signed = await client.auth.signInWithPassword({ email: account[1], password: account[2] });
assert.equal(signed.error, null); const adminId = signed.data.user.id;
const membership = await client.from('admin_memberships').select('role').eq('user_id', adminId);
assert.ok(!membership.error && membership.data.some(row => row.role === 'super_admin'));
const slides = [
  { category: 'pickup', image: 'banner-pickup-v1.jpg', headline: 'One task.\nOne less\nthing to do.', subtitle: 'Pickups, parcels and everyday errands, handled your way.' },
  { category: 'shopping', image: 'banner-shopping-v1.jpg', headline: 'Your list.\nA little\nmore time.', subtitle: 'Shopping and essentials, with help from a local TaskHero.' },
  { category: 'assistant', image: 'banner-assistant-v1.jpg', headline: 'Your task.\nYour way.', subtitle: 'Personal assistance and custom tasks. Tell us what you need.' },
];
const report = [];
try {
  for (const [index, slide] of slides.entries()) {
    const existing = await client.from('home_content').select('id,image_path,body').eq('audience', 'customer').eq('headline', slide.headline).maybeSingle();
    assert.equal(existing.error, null);
    if (existing.data) {
      const updated = await client.from('home_content').update({ body: { ...existing.data.body, attrs: { ...existing.data.body.attrs, booking_category: slide.category } }, updated_by: adminId }).eq('id', existing.data.id);
      assert.equal(updated.error, null); report.push({ id: existing.data.id, image_path: existing.data.image_path }); continue;
    }
    const path = `cms/${adminId}/${crypto.randomUUID()}.jpg`;
    const file = await readFile(resolve(root, 'apps/mobile/assets/campaigns', slide.image));
    const uploaded = await client.storage.from('campaigns').upload(path, file, { contentType: 'image/jpeg', upsert: false, cacheControl: '3600' });
    assert.equal(uploaded.error, null);
    const created = await client.from('home_content').insert({ audience: 'customer', kind: 'promotion', headline: slide.headline, subtitle: slide.subtitle,
      body: { type: 'doc', attrs: { booking_category: slide.category }, content: [{ type: 'paragraph' }] }, image_path: path, background_hex: '#124c33', cta_label: 'BOOK NOW', cta_target: 'book', sort_order: (index + 1) * 10,
      is_published: false, created_by: adminId, updated_by: adminId }).select('id,image_path').single();
    assert.equal(created.error, null); report.push(created.data);
    console.log(`Saved campaign draft ${index + 1}`);
  }
  assert.equal(report.length, 3);
  const publish = await client.from('home_content').update({ is_published: true, updated_by: adminId }).in('id', report.map(row => row.id)).select('id');
  assert.equal(publish.error, null); assert.equal(publish.data.length, 3);
  // Replace only the two previous Taskro campaigns created in this chat. No deletion.
  const previous = await client.from('home_content').update({ is_published: false, updated_by: adminId }).in('id', ['906d4b66-21b6-40f5-b440-dde125b7ef6b', '650ec13f-9baa-4c4e-b5de-65bb249dab68']).eq('created_by', adminId);
  assert.equal(previous.error, null);
  await mkdir(resolve(root, 'outputs/services-p2p-2026-10-29'), { recursive: true });
  await writeFile(resolve(root, 'outputs/services-p2p-2026-10-29/campaigns.json'), JSON.stringify(report, null, 2));
  console.log('PASS three published campaigns, existing campaigns preserved as drafts');
} finally { await client.auth.signOut({ scope: 'local' }); }

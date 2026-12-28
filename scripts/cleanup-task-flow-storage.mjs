import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';

const root = resolve(import.meta.dirname, '..');
const targets = JSON.parse(process.env.TASKRO_QA_STORAGE_TARGETS || '[]');
assert.ok(Array.isArray(targets) && targets.length <= 30);
const accounts = await readFile(resolve(root, 'outputs/taskro-accounts-2026-10-11.txt'), 'utf8');
const env = Object.fromEntries((await readFile(resolve(root, 'apps/mobile/.env.local'), 'utf8')).split(/\r?\n/).filter(line => /^[A-Z_]+=/.test(line)).map(line => { const i = line.indexOf('='); return [line.slice(0, i), line.slice(i + 1).replace(/^['"]|['"]$/g, '')]; }));
let removed = 0;
for (const label of ['Customer', 'TaskHero']) {
  const match = accounts.match(new RegExp(`(?:^|\n)${label}\nLogin: ([^\n]+)\nPassword: ([^\n]+)`));
  assert.ok(match);
  const client = createClient(env.EXPO_PUBLIC_SUPABASE_URL, env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await client.auth.signInWithPassword({ email: match[1], password: match[2] });
  assert.ok(!error && data.user);
  for (const target of targets.filter(item => item.owner_id === data.user.id)) {
    assert.ok(['task-request-media', 'quote-proposal-audio', 'task-chat-media'].includes(target.bucket));
    assert.ok(new RegExp(`^${data.user.id}/[0-9a-f-]{36}/[0-9a-f-]{36}\\.(wav|png)$`).test(target.path));
    const response = await client.storage.from(target.bucket).remove([target.path]);
    assert.ok(!response.error, 'Could not clear an owned QA storage object');
    removed++;
  }
}
assert.equal(removed, targets.length);
console.log(`PASS removed ${removed} owned QA upload objects after their test task records were cleared`);

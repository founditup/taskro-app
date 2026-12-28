// Run from any directory: node apps/admin/scripts/verify-live-read.cjs
// Authentication plus SELECTs only. No admin mutation RPCs or record writes.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const { createClient } = require('@supabase/supabase-js');
const adminDir = path.resolve(__dirname, '..');
async function main() {
  const env = {};
  for (const line of fs.readFileSync(path.join(adminDir, '.env.local'), 'utf8').split('\n')) {
    const match = line.match(/^([A-Z_]+)=(.*)$/);
    if (match) env[match[1]] = match[2].trim().replace(/^['"]|['"]$/g, '');
  }
  const credentials = fs.readFileSync(path.resolve(adminDir, '../../outputs/taskro-official-admin-2026-10-11.txt'), 'utf8');
  const email = credentials.match(/^Email:\s*(.+)$/m)?.[1].trim();
  const password = credentials.match(/^Password:\s*(.+)$/m)?.[1].trim();
  if (!email || !password) throw new Error('Missing acceptance credentials');
  const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const auth = await db.auth.signInWithPassword({ email, password });
  if (auth.error) throw new Error('Authentication failed');
  const uid = auth.data.user.id;
  const [membership, profile] = await Promise.all([
    db.from('admin_memberships').select('role').eq('user_id', uid),
    db.from('profiles').select('status').eq('id', uid).single(),
  ]);
  if (membership.error || profile.error || profile.data?.status !== 'active'
      || !membership.data?.some(row => row.role === 'super_admin')) throw new Error('Admin verification failed');
  console.log('Active dedicated super-admin authenticated. SELECT queries only.');
  const catalog = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(adminDir, 'lib/live-data.ts'), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText, { exports: catalog });
  for (const dataset of catalog.datasets) {
    const columns = [...new Set([...dataset.columns, ...(dataset.details || []),
      ...(dataset.table === 'wallet_balances' ? [] : [dataset.table === 'hero_profiles' ? 'user_id' : 'id']),
      ...(dataset.table === 'tasks' ? ['version'] : [])])].join(',');
    const result = await db.from(dataset.table).select(columns, { count: 'exact' }).order(dataset.order).range(0, 24);
    console.log(`${dataset.table}: ${result.error ? 'FAILED' : `OK, ${result.count ?? 0} visible`}`);
    if (result.error) process.exitCode = 1;
  }
  for (const table of ['home_content', 'offline_payment_settings', 'offline_payment_claims', 'task_stops']) {
    const result = await db.from(table).select('*', { count: 'exact' }).limit(1);
    console.log(`${table}: ${result.error ? 'FAILED' : 'OK'}`);
    if (result.error) process.exitCode = 1;
  }
}
main().catch(() => {
  console.error('Verification stopped: check configuration, acceptance credentials, connectivity and admin access. Details suppressed to protect secrets.');
  process.exitCode = 1;
});

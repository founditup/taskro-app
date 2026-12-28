import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const envText = await readFile(resolve(root, 'apps/mobile/.env.local'), 'utf8');
const accountsText = await readFile(resolve(root, 'outputs/taskro-accounts-2026-10-11.txt'), 'utf8');
const env = Object.fromEntries(envText.split(/\r?\n/).filter(line => /^[A-Z_]+=/.test(line)).map(line => {
  const index = line.indexOf('=');
  return [line.slice(0, index), line.slice(index + 1).replace(/^['"]|['"]$/g, '')];
}));
const url = env.EXPO_PUBLIC_SUPABASE_URL;
const key = env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!url || !key) throw new Error('Public Supabase configuration is missing.');

function account(label) {
  const section = accountsText.match(new RegExp(`(?:^|\\n)${label}\\nLogin: ([^\\n]+)\\nPassword: ([^\\n]+)`));
  if (!section) throw new Error(`Missing ${label} acceptance-test credentials.`);
  return { email: section[1], password: section[2] };
}
async function request(path, token, init = {}) {
  const response = await fetch(`${url}${path}`, { ...init, headers: {
    apikey: key, Authorization: `Bearer ${token ?? key}`, ...(init.body ? { 'Content-Type': 'application/json' } : {}),
    ...init.headers,
  } });
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new Error(`${path} returned HTTP ${response.status}: ${body?.message ?? body?.error ?? 'request failed'}`);
  return body;
}
async function signIn(label) {
  const credentials = account(label);
  const body = await request('/auth/v1/token?grant_type=password', null, {
    method: 'POST', body: JSON.stringify(credentials),
  });
  if (!body.access_token || !body.user?.id) throw new Error(`${label}: missing authenticated session.`);
  return { token: body.access_token, userId: body.user.id };
}
async function anonymousBookingsBlocked() {
  try {
    const rows = await request('/rest/v1/tasks?select=id,status', null);
    return Array.isArray(rows) && rows.length === 0;
  } catch (error) {
    return /HTTP (401|403)/.test(String(error));
  }
}
function check(condition, message) {
  if (!condition) throw new Error(message);
  process.stdout.write(`PASS ${message}\n`);
}
async function rawRequest(path, token, body) {
  const response = await fetch(`${url}${path}`, {
    method: 'POST', signal: AbortSignal.timeout(15000),
    headers: { apikey: key, Authorization: `Bearer ${token ?? key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => null);
  // Return only status/code to avoid logging sensitive response bodies.
  return { status: response.status, code: data?.code, data };
}
async function stateFingerprint(token) {
  const [tasks, payments, claims, events] = await Promise.all([
    request('/rest/v1/tasks?select=id,status,version&order=id', token),
    request('/rest/v1/payments?select=id,task_id,status,captured_paise&order=id', token),
    request('/rest/v1/offline_payment_claims?select=id,status,payment_id&order=id', token),
    request('/rest/v1/task_events?select=id&order=id', token),
  ]);
  return JSON.stringify({ tasks, payments, claims, events });
}
const [admin, hero, customer] = await Promise.all([
  signIn('Super admin'), signIn('TaskHero'), signIn('Customer'),
]);
const [adminMembership, customerMembership, heroMembership, customerTasks, adminTasks, heroTasks, anonTasks, categories, heroProfile, adminOfflineSettings, customerOfflineSettings, heroOfflineClaims, customerOfflineClaims] = await Promise.all([
  request(`/rest/v1/admin_memberships?select=user_id,role&user_id=eq.${admin.userId}`, admin.token),
  request(`/rest/v1/admin_memberships?select=user_id,role&user_id=eq.${customer.userId}`, customer.token),
  request(`/rest/v1/admin_memberships?select=user_id,role&user_id=eq.${hero.userId}`, hero.token),
  request('/rest/v1/tasks?select=id,status,task_number,customer_id,payment_method', customer.token),
  request('/rest/v1/tasks?select=id,status,task_number,customer_id,payment_method', admin.token),
  request('/rest/v1/tasks?select=id,status,task_number,customer_id,payment_method', hero.token),
  anonymousBookingsBlocked(),
  request('/rest/v1/categories?select=id&is_active=eq.true', customer.token),
  request(`/rest/v1/hero_profiles?select=user_id,kyc_status&user_id=eq.${hero.userId}`, hero.token),
  request('/rest/v1/offline_payment_settings?select=id,is_active,version', admin.token),
  request('/rest/v1/offline_payment_settings?select=id,is_active', customer.token),
  request('/rest/v1/offline_payment_claims?select=id', hero.token),
  request('/rest/v1/offline_payment_claims?select=id', customer.token),
]);
check(adminMembership.some(row => row.user_id === admin.userId && row.role === 'super_admin'), 'super admin membership is visible to its owner');
check(customerMembership.length === 0 && heroMembership.length === 0, 'customer and TaskHero have no admin membership');
check(customerTasks.every(row => row.customer_id === customer.userId), 'customer sees only owned tasks');
check(adminTasks.some(row => row.task_number === 'TK-3D46F1504038' && row.status === 'cancelled'), 'admin sees the cancelled acceptance booking');
check(customerTasks.some(row => row.task_number === 'TK-3D46F1504038' && row.status === 'cancelled'), 'customer sees the cancelled booking in history');
check(heroTasks.length === 0 && heroProfile[0]?.kyc_status === 'not_started', 'unverified TaskHero sees no claimable booking');
check(anonTasks, 'anonymous client cannot read bookings');
check(categories.length >= 8, 'live active service catalog is readable');
check(adminOfflineSettings.length === 1 && adminOfflineSettings[0].is_active === false, 'admin sees inactive payment instructions awaiting official UPI/link configuration');
check(customerOfflineSettings.length === 0, 'customer cannot see inactive payment instructions');
check(heroOfflineClaims.length === 0 && customerOfflineClaims.length === 0, 'payment claims are hidden from non-admin accounts');
// This stable, argument-free RPC is a read. Never probe a write RPC, even with
// an unauthorized identity: a regression could make the probe mutate live data.
const pendingHeroGetsNoCoordinates = await request('/rest/v1/rpc/available_task_stop_coordinates', hero.token);
check(Array.isArray(pendingHeroGetsNoCoordinates) && pendingHeroGetsNoCoordinates.length === 0, 'unverified TaskHero cannot read available task coordinates');
const fixture = customerTasks.find(row => row.task_number === 'TK-3D46F1504038');
check(Boolean(fixture), 'cancelled customer fixture exists for targeted RLS checks');
const [heroForeignTask, heroForeignStops, customerStops, adminStops, customerPayments] = await Promise.all([
  request(`/rest/v1/tasks?select=id&id=eq.${fixture.id}`, hero.token),
  request(`/rest/v1/task_stops?select=id&task_id=eq.${fixture.id}`, hero.token),
  request(`/rest/v1/task_stops?select=id&task_id=eq.${fixture.id}`, customer.token),
  request(`/rest/v1/task_stops?select=id&task_id=eq.${fixture.id}`, admin.token),
  request('/rest/v1/payments?select=task_id,status,captured_paise,refunded_paise', customer.token),
]);
check(heroForeignTask.length === 0 && heroForeignStops.length === 0 && customerStops.length > 0 && adminStops.length === customerStops.length,
  'TaskHero cannot read customer fixture or stops; customer/admin can read fixture stops');
const pendingOnlineIds = new Set(customerTasks.filter(row => row.payment_method === 'online' && row.status === 'payment_pending').map(row => row.id));
check(customerPayments.every(row => !pendingOnlineIds.has(row.task_id) || row.status !== 'captured' || Number(row.captured_paise) <= Number(row.refunded_paise)),
  `pending online bookings have no net captured payment (${pendingOnlineIds.size} pending)`);
const beforeNegativeProbes = await stateFingerprint(admin.token);
const deniedCall = {
  p_task_id: '00000000-0000-0000-0000-000000000000',
  p_amount_paise: 0, p_payer_reference: '', p_proof_storage_path: '', p_note: '',
};
for (const [role, token] of [['anonymous', null], ['customer', customer.token], ['TaskHero', hero.token]]) {
  const response = await rawRequest('/rest/v1/rpc/admin_record_offline_payment', token, deniedCall);
  const denied = role === 'anonymous'
    ? [401, 403, 404].includes(response.status)
    : [401, 403].includes(response.status) && response.code === '42501';
  check(denied, `${role} cannot call admin_record_offline_payment (HTTP ${response.status}, code ${response.code ?? 'none'})`);
}
const receiptBucket = 'offline-payment-proofs';
async function listReceipts(token) {
  return rawRequest(`/storage/v1/object/list/${receiptBucket}`, token, { prefix: '', limit: 100 });
}
const adminReceiptList = await listReceipts(admin.token);
check(adminReceiptList.status === 200 && Array.isArray(adminReceiptList.data),
  `finance admin can list private receipt bucket (HTTP ${adminReceiptList.status})`);
for (const [role, token] of [['anonymous', null], ['customer', customer.token], ['TaskHero', hero.token]]) {
  const response = await listReceipts(token);
  check([401, 403].includes(response.status) || (response.status === 200 && Array.isArray(response.data) && response.data.length === 0),
    `${role} cannot list receipt objects (HTTP ${response.status}; visible ${Array.isArray(response.data) ? response.data.length : 0})`);
}
if (adminReceiptList.data.length === 0) {
  process.stdout.write('BLOCKED existing receipt download RLS: private bucket has no receipt fixture; no fake receipt uploaded.\n');
} else {
  // Listing is only an indicator; download denial requires a real object path.
  process.stdout.write('BLOCKED existing receipt download RLS: nested object path was not inferred from root listing.\n');
}
check(beforeNegativeProbes === await stateFingerprint(admin.token),
  'payment, claim, task status/version and task-event state unchanged by negative probes');
for (const [name, origin] of [['customer', 'https://www.taskro.co.in'], ['admin', 'https://taskro-admin.vercel.app']]) {
  const response = await fetch(origin, { signal: AbortSignal.timeout(15000) });
  await response.body?.cancel();
  check(response.ok, `${name} web origin returns HTTP ${response.status}`);
}
const mapplsKey = env.EXPO_PUBLIC_MAPPLS_API_KEY;
if (mapplsKey) {
  const search = new URL('https://search.mappls.com/search/places/autosuggest/json');
  search.searchParams.set('query', 'RS Puram');
  search.searchParams.set('access_token', mapplsKey);
  search.searchParams.set('region', 'ind');
  search.searchParams.set('location', '11.0168,76.9558');
  for (const origin of ['https://taskro-app.vercel.app', 'https://www.taskro.co.in']) {
    try {
      const response = await fetch(search, { headers: { Origin: origin, Referer: `${origin}/` }, signal: AbortSignal.timeout(15000) });
      const body = await response.json().catch(() => null);
      // Do not log the request URL: its query string contains the Mappls key.
      const available = response.ok && Array.isArray(body?.suggestedLocations) && body.suggestedLocations.length > 0;
      const production = origin === 'https://www.taskro.co.in';
      process.stdout.write(`${available ? 'PASS' : production ? 'FAIL' : 'BLOCKED'} Mappls autosuggest from ${origin}: HTTP ${response.status}; suggestions ${body?.suggestedLocations?.length ?? 0}\n`);
      if (production && !available) process.exitCode = 1;
    } catch {
      process.stdout.write(`BLOCKED Mappls autosuggest from ${origin}: request failed\n`);
    }
  }
} else process.stdout.write('BLOCKED Mappls autosuggest: no local public web key configured\n');
process.stdout.write('BLOCKED browser pin/search interaction, reset callback, native maps, claim/proof/completion, and payment settlement need approved accounts/configuration or would mutate live state.\n');
process.stdout.write('Live acceptance smoke complete. No application records were created or changed.\n');

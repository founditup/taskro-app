import { readFile, writeFile, mkdir, mkdtemp, rm } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';

const root = resolve(import.meta.dirname, '..');
const origin = process.env.TASKRO_TEST_ORIGIN || 'http://localhost:8083';
const { chromium } = await import(process.env.TASKRO_PLAYWRIGHT_MODULE || 'playwright');
const text = await readFile(resolve(root, 'outputs/taskro-accounts-2026-10-11.txt'), 'utf8');
const env = Object.fromEntries((await readFile(resolve(root, 'apps/mobile/.env.local'), 'utf8')).split(/\r?\n/).filter(line => /^[A-Z_]+=/.test(line)).map(line => { const i = line.indexOf('='); return [line.slice(0, i), line.slice(i + 1).replace(/^['"]|['"]$/g, '')]; }));
function credentials(label) {
  const match = text.match(new RegExp(`(?:^|\n)${label}\nLogin: ([^\n]+)\nPassword: ([^\n]+)`));
  assert.ok(match, `Missing ${label} acceptance account`);
  return { email: match[1], password: match[2] };
}
async function clientFor(label) {
  const client = createClient(env.EXPO_PUBLIC_SUPABASE_URL, env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await client.auth.signInWithPassword(credentials(label));
  assert.ok(!error && data.user, `${label} API sign-in failed`);
  return { client, id: data.user.id };
}
const customer = await clientFor('Customer');
const hero = await clientFor('TaskHero');
const output = resolve(root, 'outputs/task-flow-2026-10-22');
await mkdir(output, { recursive: true });
const reportPath = resolve(output, 'verification.json');
const { data: profile, error: profileError } = await hero.client.from('hero_profiles').select('is_online').eq('user_id', hero.id).single();
assert.ok(!profileError && profile);
const report = { run: process.env.TASKRO_QA_RUN_ID || String(Date.now()), origin, customerId: customer.id, heroId: hero.id, originalHeroOnline: profile.is_online, taskId: null, taskTitle: '', checks: [], storage: [] };
report.taskTitle = `[QA] Audio task ${report.run}`;
const save = () => writeFile(reportPath, JSON.stringify(report, null, 2));
const pass = async message => { report.checks.push(message); console.log(`PASS ${message}`); await save(); };
await save();
const temporary = await mkdtemp(join(tmpdir(), 'taskro-audio-qa-'));
const wavPath = join(temporary, 'task-brief.wav');
const samples = 8000;
const wav = Buffer.alloc(44 + samples * 2);
wav.write('RIFF', 0); wav.writeUInt32LE(wav.length - 8, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16);
wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(8000, 24); wav.writeUInt32LE(16000, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(samples * 2, 40);
for (let i = 0; i < samples; i++) wav.writeInt16LE(Math.round(Math.sin(i / 8000 * 440 * 2 * Math.PI) * 1200), 44 + i * 2);
await writeFile(wavPath, wav);
const browser = await chromium.launch({ headless: true, args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
async function login(label, home) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ['geolocation', 'microphone', 'camera'], geolocation: { latitude: 0, longitude: 0 } });
  await context.addInitScript(() => {
    window.__taskroQAPeers = [];
    window.RTCPeerConnection = new Proxy(window.RTCPeerConnection, { construct(target, args) { const peer = Reflect.construct(target, args); window.__taskroQAPeers.push(peer); return peer; } });
  });
  const page = await context.newPage();
  await page.goto(`${origin}/onboarding/sign-in`);
  await page.getByPlaceholder('you@example.com').fill(credentials(label).email);
  await page.getByPlaceholder('Enter your password', { exact: true }).fill(credentials(label).password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.waitForURL(`**/${home}`, { timeout: 30000 });
  return page;
}
async function chooseFile(page, button, path) {
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: button, exact: true }).click();
  await (await chooser).setFiles(path);
}
async function mediaPlays(page, index = 0) {
  const player = page.locator('audio').nth(index);
  await player.waitFor();
  await player.evaluate(async element => { await element.play(); });
  await page.waitForFunction(i => { const player = document.querySelectorAll('audio')[i]; return player && player.readyState >= 2 && player.duration > 0; }, index);
}
async function waitConnected(page, kind) {
  await page.getByText('Connected', { exact: true }).waitFor({ timeout: 45000 });
  await page.waitForFunction(async expected => {
    for (const peer of window.__taskroQAPeers) {
      if (peer.connectionState !== 'connected') continue;
      const stats = [...(await peer.getStats()).values()];
      if (stats.some(row => row.type === 'inbound-rtp' && row.kind === expected && row.bytesReceived > 0)) return true;
    }
    return false;
  }, kind === 'video' ? 'video' : 'audio', { timeout: 30000 });
}
try {
  const c = await login('Customer', 'home');
  await c.goto(`${origin}/create`);
  await c.getByPlaceholder('What do you need done?').fill(report.taskTitle);
  await c.getByPlaceholder('Describe the outcome and instructions').fill('Controlled QA check for an audio brief, quote selection, private messages and calls. No real service is requested.');
  await chooseFile(c, 'Choose audio or video', wavPath);
  await mediaPlays(c);
  await c.getByLabel('Use current location', { exact: true }).first().click();
  await c.getByText('Selected pin · 0.00000, 0.00000', { exact: true }).waitFor();
  await c.getByPlaceholder('₹250', { exact: true }).fill('300');
  await c.getByRole('button', { name: 'Review task', exact: true }).click();
  await c.getByRole('button', { name: 'Confirm & request quotes', exact: true }).click();
  await c.waitForURL('**/track?*', { timeout: 30000 });
  report.taskId = new URL(c.url()).searchParams.get('id');
  assert.ok(report.taskId);
  await save();
  const taskBrief = await customer.client.from('task_media').select('storage_path,created_at').eq('task_id', report.taskId);
  assert.ok(!taskBrief.error && taskBrief.data?.length === 1);
  report.storage.push({ bucket: 'task-request-media', path: taskBrief.data[0].storage_path, owner: 'customer' });
  const submission = await customer.client.from('task_events').select('occurred_at').eq('task_id', report.taskId).eq('to_status', 'requested').single();
  assert.ok(!submission.error && Date.parse(taskBrief.data[0].created_at) <= Date.parse(submission.data.occurred_at));
  await pass('Customer creates a quote booking with a playable audio brief; brief is saved before publication');

  const online = await hero.client.from('hero_profiles').update({ is_online: true }).eq('user_id', hero.id);
  assert.ok(!online.error);
  const h = await login('TaskHero', 'hero');
  await h.goto(`${origin}/hero/quote?taskId=${report.taskId}`);
  await h.getByPlaceholder('Your quote in rupees', { exact: true }).fill('250');
  await h.getByPlaceholder('Message to customer (optional)').fill('I can complete this task. Here is my audio proposal.');
  await mediaPlays(h);
  await chooseFile(h, 'Attach audio proposal (optional)', wavPath);
  await h.getByRole('button', { name: 'Submit quote', exact: true }).click();
  await h.getByText('Your audio proposal', { exact: true }).first().waitFor({ timeout: 30000 });
  const quote = await hero.client.from('task_quotes').select('id').eq('task_id', report.taskId).eq('hero_id', hero.id).single();
  assert.ok(!quote.error && quote.data);
  const proposal = await hero.client.from('quote_media').select('storage_path').eq('quote_id', quote.data.id).single();
  assert.ok(!proposal.error && proposal.data);
  report.storage.push({ bucket: 'quote-proposal-audio', path: proposal.data.storage_path, owner: 'hero' });
  await pass('TaskHero listens to the brief and submits a rupee quote with an audio proposal');

  await c.goto(`${origin}/quotes?taskId=${report.taskId}`);
  await mediaPlays(c, 1);
  await c.screenshot({ path: resolve(output, 'compare-audio-quotes.png') });
  await c.getByRole('button', { name: 'Choose this quote', exact: true }).click();
  await c.getByRole('button', { name: 'Confirm this TaskHero', exact: true }).click();
  await c.waitForURL('**/messages?*');
  await c.getByLabel('Message', { exact: true }).waitFor();
  const assigned = await customer.client.from('tasks').select('assigned_hero_id,status').eq('id', report.taskId).single();
  assert.equal(assigned.data?.assigned_hero_id, hero.id);
  await pass('Customer hears the proposal, accepts the quote and opens the selected TaskHero chat');

  await h.goto(`${origin}/hero/chat?taskId=${report.taskId}`);
  await c.getByLabel('Message', { exact: true }).fill('QA message from the task giver');
  await c.getByRole('button', { name: 'Send message', exact: true }).click();
  await h.getByText('QA message from the task giver', { exact: true }).waitFor({ timeout: 25000 });
  await chooseFile(c, 'Attach photo', resolve(root, 'apps/mobile/assets/brand/taskro-mark.png'));
  await c.getByLabel('Message', { exact: true }).fill('QA shared photo');
  await c.getByRole('button', { name: 'Send message', exact: true }).click();
  await h.getByRole('button', { name: 'Open shared photo', exact: true }).waitFor({ timeout: 25000 });
  await h.getByRole('button', { name: 'Open shared photo', exact: true }).click();
  await h.getByLabel('Shared photo, expanded', { exact: true }).waitFor();
  await h.getByRole('button', { name: 'Close photo', exact: true }).click();
  await chooseFile(h, 'Attach audio', wavPath);
  await h.getByRole('button', { name: 'Send message', exact: true }).click();
  await c.locator('audio').waitFor({ timeout: 25000 });
  await mediaPlays(c);
  await c.screenshot({ path: resolve(output, 'customer-chat.png') });
  await h.screenshot({ path: resolve(output, 'hero-chat.png') });
  await pass('Both parties exchange text, private photos with full-screen viewing, and playable audio in chat');

  for (const kind of ['voice', 'video']) {
    await c.getByRole('button', { name: kind === 'voice' ? 'Voice call' : 'Video call', exact: true }).click();
    await c.getByRole('button', { name: kind === 'voice' ? 'Voice call' : 'Video call', exact: true }).click();
    await h.getByText(`Incoming ${kind} call`, { exact: true }).waitFor({ timeout: 30000 });
    await h.getByText(`Incoming ${kind} call`, { exact: true }).click();
    await h.getByRole('button', { name: `Answer ${kind} call`, exact: true }).click();
    await Promise.all([waitConnected(c, kind), waitConnected(h, kind)]);
    await c.getByRole('button', { name: 'Mute mic', exact: true }).click();
    await c.getByRole('button', { name: 'Unmute mic', exact: true }).click();
    if (kind === 'video') {
      await c.getByRole('button', { name: 'Turn camera off', exact: true }).click();
      await c.getByRole('button', { name: 'Turn camera on', exact: true }).click();
    }
    await c.screenshot({ path: resolve(output, `${kind}-call.png`) });
    await c.getByRole('button', { name: 'Hang up', exact: true }).click();
    await h.getByText('Call ended', { exact: true }).waitFor({ timeout: 15000 });
    assert.equal(await h.evaluate(() => window.__taskroQAPeers.some(peer => peer.connectionState !== 'closed')), false);
    await pass(`${kind} call connects between two isolated clients, receives real WebRTC media, supports controls and ends for both parties`);
    await c.goto(`${origin}/messages?task=${report.taskId}`);
    await h.goto(`${origin}/hero/chat?taskId=${report.taskId}`);
    await c.getByLabel('Message', { exact: true }).waitFor();
    await h.getByLabel('Message', { exact: true }).waitFor();
  }
} catch (error) {
  report.error = error.message;
  for (const [index, context] of browser.contexts().entries()) {
    const page = context.pages().at(-1);
    if (page && !page.isClosed()) await page.screenshot({ path: resolve(output, `failure-${index}.png`) }).catch(() => {});
  }
  throw error;
} finally {
  if (!report.taskId) {
    const found = await customer.client.from('tasks').select('id').eq('customer_id', customer.id).eq('title', report.taskTitle).maybeSingle();
    report.taskId = found.data?.id ?? null;
  }
  if (report.taskId) {
    const messages = await customer.client.from('messages').select('sender_id,attachment_path,conversations!inner(task_id)').eq('conversations.task_id', report.taskId).not('attachment_path', 'is', null);
    for (const item of messages.data ?? []) report.storage.push({ bucket: 'task-chat-media', path: item.attachment_path, owner: item.sender_id === hero.id ? 'hero' : 'customer' });
  }
  await hero.client.from('hero_profiles').update({ is_online: report.originalHeroOnline }).eq('user_id', hero.id);
  await save();
  await browser.close();
  await rm(temporary, { recursive: true });
}

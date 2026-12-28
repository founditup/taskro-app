import { readFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';

const root = resolve(import.meta.dirname, '..');
const origin = process.env.TASKRO_TEST_ORIGIN || 'http://localhost:8083';
assert.ok(['http://localhost:8083', 'https://www.taskro.co.in', 'https://taskro-app.vercel.app'].includes(origin));
const { chromium } = await import(process.env.TASKRO_PLAYWRIGHT_MODULE || 'playwright');
const accountText = await readFile(resolve(root, 'outputs/taskro-accounts-2026-10-11.txt'), 'utf8');
const env = Object.fromEntries((await readFile(resolve(root, 'apps/mobile/.env.local'), 'utf8')).split(/\r?\n/).filter(line => /^[A-Z_]+=/.test(line)).map(line => { const i = line.indexOf('='); return [line.slice(0, i), line.slice(i + 1).replace(/^['"]|['"]$/g, '')]; }));
const report = JSON.parse(await readFile(resolve(root, 'outputs/task-flow-2026-10-22/verification.json'), 'utf8'));
const screenshots = resolve(root, 'outputs/task-flow-2026-10-22');
await mkdir(screenshots, { recursive: true });
const browser = await chromium.launch({ headless: true, args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
const clients = [];
try {
  for (const [label, embedded] of [['Customer', true], ['TaskHero', false]]) {
    const match = accountText.match(new RegExp(`(?:^|\n)${label}\nLogin: ([^\n]+)\nPassword: ([^\n]+)`));
    assert.ok(match);
    const client = createClient(env.EXPO_PUBLIC_SUPABASE_URL, env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await client.auth.signInWithPassword({ email: match[1], password: match[2] });
    assert.ok(!error && data.session);
    clients.push(client);
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ['microphone', 'camera'] });
    await context.addInitScript(({ session, key, embedded, origin }) => {
      if (location.origin !== origin) return;
      localStorage.setItem(key, JSON.stringify(session));
      window.__nativeEvents = [];
      if (embedded) window.ReactNativeWebView = { postMessage: value => window.__nativeEvents.push(JSON.parse(value)) };
    }, { session: data.session, key: `sb-${new URL(env.EXPO_PUBLIC_SUPABASE_URL).hostname.split('.')[0]}-auth-token`, embedded, origin });
    const page = await context.newPage();
    if (label === 'Customer') {
      await page.goto(`${origin}/create`);
      await page.getByText('Book a TaskHero', { exact: true }).waitFor();
      await page.getByText('Your audio or video brief (optional)', { exact: true }).waitFor();
      await page.getByText('Nearby TaskHeroes can submit prices. You choose one before the task is assigned.', { exact: true }).waitFor();
    }
    await page.goto(`${origin}/${label === 'Customer' ? 'messages?task=' : 'hero/chat?taskId='}${report.taskId}`);
    await page.getByRole('button', { name: 'Attach photo', exact: true }).waitFor();
    await page.getByRole('button', { name: 'Attach audio', exact: true }).waitFor();
    await page.getByText('QA message from the task giver', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Open shared photo', exact: true }).waitFor();
    await page.locator('audio').evaluate(async element => { await element.play(); });
    await page.screenshot({ path: resolve(screenshots, `${new URL(origin).hostname}-${label.toLowerCase()}-chat.png`) });
    await page.goto(`${origin}/call?taskId=${report.taskId}&kind=voice${embedded ? '&nativeCall=1' : ''}`);
    await page.getByRole('button', { name: 'Voice call', exact: true }).waitFor();
  }
  const caller = browser.contexts()[0].pages()[0];
  const receiver = browser.contexts()[1].pages()[0];
  await caller.getByRole('button', { name: 'Voice call', exact: true }).click();
  await receiver.getByRole('button', { name: 'Answer voice call', exact: true }).click({ timeout: 30000 });
  await Promise.all([caller.getByText('Connected', { exact: true }).waitFor({ timeout: 45000 }), receiver.getByText('Connected', { exact: true }).waitFor({ timeout: 45000 })]);
  await caller.waitForFunction(() => window.__nativeEvents.some(event => event.type === 'taskro-call-active'));
  const session = (await clients[0].auth.getSession()).data.session;
  await caller.evaluate(detail => window.dispatchEvent(new CustomEvent('taskro-native-session', { detail })), { access_token: session.access_token, refresh_token: session.refresh_token });
  await caller.getByText('Connected', { exact: true }).waitFor();
  await caller.getByRole('button', { name: '← Back', exact: true }).click();
  assert.ok(await caller.evaluate(() => window.__nativeEvents.some(event => event.type === 'taskro-close-call')));
  const open = await clients[0].from('call_sessions').select('id').eq('task_id', report.taskId).is('ended_at', null).single();
  assert.ok(!open.error && open.data);
  await clients[0].rpc('end_task_call', { p_call_id: open.data.id });
  await receiver.getByText('Call ended', { exact: true }).waitFor({ timeout: 15000 });
  console.log(`PASS ${new URL(origin).hostname}: booking audio/default quotes, private chat/photo/audio playback, embedded session bootstrap, connected call, token update bridge, native close and peer hangup`);
} finally {
  for (const client of clients) {
    const open = await client.from('call_sessions').select('id').eq('task_id', report.taskId).is('ended_at', null);
    for (const call of open.data ?? []) await client.rpc('end_task_call', { p_call_id: call.id });
  }
  await browser.close();
}

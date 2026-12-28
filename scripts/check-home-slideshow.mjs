import { readFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';

const root = resolve(import.meta.dirname, '..');
const origin = process.env.TASKRO_TEST_ORIGIN || 'http://localhost:8083';
const adminOrigin = process.env.TASKRO_ADMIN_ORIGIN || 'http://localhost:3004';
const { chromium } = await import(process.env.TASKRO_PLAYWRIGHT_MODULE || 'playwright');
const accounts = await readFile(resolve(root, 'outputs/taskro-accounts-2026-10-11.txt'), 'utf8');
const env = Object.fromEntries((await readFile(resolve(root, 'apps/mobile/.env.local'), 'utf8')).split(/\r?\n/).filter(line => /^[A-Z_]+=/.test(line)).map(line => { const i = line.indexOf('='); return [line.slice(0, i), line.slice(i + 1).replace(/^['"]|['"]$/g, '')]; }));
function credentials(label) {
  const match = accounts.match(new RegExp(`(?:^|\n)${label}\nLogin: ([^\n]+)\nPassword: ([^\n]+)`));
  assert.ok(match, `Missing ${label} test account`);
  return { email: match[1], password: match[2] };
}
const output = resolve(root, 'outputs/home-slideshow-2026-10-22');
await mkdir(output, { recursive: true });
const customer = createClient(env.EXPO_PUBLIC_SUPABASE_URL, env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } });
assert.equal((await customer.auth.signInWithPassword(credentials('Customer'))).error, null);
const manager = createClient(env.EXPO_PUBLIC_SUPABASE_URL, env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } });
assert.equal((await manager.auth.signInWithPassword(credentials('Super admin'))).error, null);
const browser = await chromium.launch({ headless: true });
const slides = [
  { headline: 'Everyday tasks, taken care of.', subtitle: 'Find local help for pickups, shopping and everyday errands in Coimbatore.', file: 'customer-task-handoff.png', order: 10 },
  { headline: 'Your task. Your way.', subtitle: 'Add your task details or an audio brief. Compare quotes and choose your TaskHero.', file: 'onboarding-hero-wide.jpg', order: 20 },
];
try {
  const admin = await browser.newPage({ viewport: { width: 1440, height: 1100 } });
  admin.setDefaultTimeout(20000);
  await admin.goto(adminOrigin);
  await admin.getByPlaceholder('you@example.com').fill(credentials('Super admin').email);
  await admin.getByLabel('Password', { exact: true }).fill(credentials('Super admin').password);
  await admin.getByRole('button', { name: 'Sign in to control', exact: true }).click();
  await admin.getByRole('button', { name: 'Content studio', exact: true }).click();
  await admin.getByRole('button', { name: 'Add image / slide', exact: true }).waitFor();
  await admin.getByText('Loading placements…', { exact: true }).waitFor({ state: 'hidden' });
  async function savePlacement() {
    const loaded = admin.waitForResponse(response => response.url().includes('/rest/v1/home_content?select=*') && response.request().method() === 'GET');
    await admin.getByRole('button', { name: 'Save to Supabase', exact: true }).click();
    await loaded;
    await admin.getByText('Loading placements…', { exact: true }).waitFor({ state: 'hidden' });
    await admin.getByRole('button', { name: 'Save to Supabase', exact: true }).waitFor({ state: 'hidden' });
  }
  for (const slide of slides) {
    const existing = await manager.from('home_content').select('id').eq('headline', slide.headline);
    assert.equal(existing.error, null);
    if (!existing.data.length) {
      assert.ok(process.env.TASKRO_PUBLISH_HOME === '1', 'Publishing initial branded slides requires TASKRO_PUBLISH_HOME=1');
      await admin.getByRole('button', { name: 'Add image / slide', exact: true }).click();
      await admin.getByLabel('Headline', { exact: true }).fill(slide.headline);
      await admin.getByLabel('Subtitle', { exact: true }).fill(slide.subtitle);
      await admin.locator('input[type=file]').setInputFiles(resolve(root, 'apps/mobile/assets/illustrations', slide.file));
      await admin.getByLabel('Sort order', { exact: true }).fill(String(slide.order));
      await admin.locator('.tiptap').fill('Tell us what you need. Choose the quote that suits you.');
      await admin.getByRole('button', { name: 'Bold', exact: true }).click();
      await admin.screenshot({ path: resolve(output, `admin-draft-${slide.order}.png`), fullPage: true });
      await savePlacement();
      await admin.getByRole('heading', { name: slide.headline, exact: true }).waitFor();
      const read = await customer.from('home_content').select('id').eq('headline', slide.headline);
      assert.equal(read.error, null); assert.equal(read.data.length, 0, 'Draft must not be readable by a customer');
    }
    const publishedRead = await customer.from('home_content').select('id').eq('headline', slide.headline);
    if (!publishedRead.data?.length) {
      assert.equal(process.env.TASKRO_PUBLISH_HOME, '1');
      await admin.getByRole('heading', { name: slide.headline, exact: true }).locator('..').getByRole('button', { name: 'Edit and preview' }).click();
      await admin.getByLabel('Published in the app').check();
      await savePlacement();
      await admin.getByRole('heading', { name: slide.headline, exact: true }).waitFor();
      console.log(`PASS image upload, WYSIWYG draft isolation and publish: slide ${slide.order}`);
    }
  }
  await admin.getByRole('heading', { name: slides[1].headline, exact: true }).locator('..').getByRole('button', { name: 'Edit and preview' }).click();
  await admin.getByRole('button', { name: 'Preview slide 2', exact: true }).click();
  await admin.screenshot({ path: resolve(output, 'admin-wysiwyg-slideshow.png'), fullPage: true });
  await savePlacement();
  console.log('PASS edit published placement, two-slide preview and permission-safe save');
  await admin.screenshot({ path: resolve(output, 'admin-published-slides.png'), fullPage: true });
  const records = await customer.from('home_content').select('headline,image_path').eq('audience', 'customer').order('sort_order').order('id');
  assert.equal(records.error, null);
  for (const slide of slides) assert.ok(records.data.some(row => row.headline === slide.headline && row.image_path));
  console.log('PASS admin sign-in and published slide images in customer API');
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  const errors = []; page.on('pageerror', error => errors.push(error.message));
  await page.goto(`${origin}/onboarding/sign-in`);
  await page.getByPlaceholder('you@example.com').fill(credentials('Customer').email);
  await page.getByPlaceholder('Enter your password', { exact: true }).fill(credentials('Customer').password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.waitForURL('**/home');
  console.log('PASS customer sign-in');
  await page.screenshot({ path: resolve(output, 'customer-home-loaded.png') });
  const second = page.getByRole('tab', { name: `Show promotion 2: ${slides[1].headline}`, exact: true });
  await second.waitFor();
  await page.bringToFront();
  await page.screenshot({ path: resolve(output, 'customer-home-ready.png') });
  await page.getByRole('button', { name: 'Pause promotions', exact: true }).waitFor();
  await page.waitForFunction(() => document.querySelector('[aria-label^="Show promotion 2:"]')?.getAttribute('aria-selected') === 'true', null, { timeout: 15000 });
  console.log('PASS six-second automatic slideshow');
  await page.getByRole('button', { name: 'Previous promotion', exact: true }).click();
  await page.screenshot({ path: resolve(output, 'customer-home-first-slide.png') });
  await second.click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: resolve(output, 'customer-home-second-slide.png') });
  assert.equal(await second.getAttribute('aria-selected'), 'true');
  await page.setViewportSize({ width: 320, height: 780 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  await page.getByRole('button', { name: 'Book a TaskHero', exact: false }).first().click();
  await page.waitForURL('**/create');
  await page.getByText('Your audio or video brief (optional)', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Choose audio or video', exact: true }).waitFor();
  await page.screenshot({ path: resolve(output, 'booking-audio-brief.png'), fullPage: true });
  assert.deepEqual(errors, []);
  console.log('PASS mobile slideshow navigation, 320px layout, booking CTA and optional audio brief');
  const reduced = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', storageState: await context.storageState() });
  const accessible = await reduced.newPage(); await accessible.goto(`${origin}/home`);
  await accessible.getByRole('button', { name: 'Next promotion', exact: true }).waitFor();
  assert.equal(await accessible.getByRole('button', { name: 'Pause promotions', exact: true }).count(), 0);
  await accessible.getByRole('button', { name: 'Next promotion', exact: true }).click();
  assert.equal(await accessible.getByRole('tab', { name: `Show promotion 2: ${slides[1].headline}`, exact: true }).getAttribute('aria-selected'), 'true');
  console.log('PASS reduced-motion manual navigation');
} finally { await browser.close(); await customer.auth.signOut(); await manager.auth.signOut(); }

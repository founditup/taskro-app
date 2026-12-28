import { readFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';

const root = resolve(import.meta.dirname, '..');
const origin = process.env.TASKRO_TEST_ORIGIN || 'http://localhost:8083';
const { chromium } = await import(process.env.TASKRO_PLAYWRIGHT_MODULE || 'playwright');
const accountText = await readFile(resolve(root, 'outputs/taskro-accounts-2026-10-11.txt'), 'utf8');
const output = resolve(root, 'outputs/insights-2026-10-22');
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true });

try {
  for (const [role, label] of [['hero', 'TaskHero'], ['customer', 'Customer']]) {
    const account = accountText.match(new RegExp(`(?:^|\n)${label}\nLogin: ([^\n]+)\nPassword: ([^\n]+)`));
    assert.ok(account, `Missing ${role} test account`);
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(`${origin}/onboarding/sign-in`);
    await page.getByPlaceholder('you@example.com').fill(account[1]);
    await page.getByPlaceholder('Enter your password', { exact: true }).fill(account[2]);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.waitForURL(role === 'hero' ? '**/hero' : '**/home', { timeout: 30000 });
    if (role === 'hero') await page.getByRole('tab', { name: 'Analytics', exact: true }).click();
    else {
      await page.getByRole('tab', { name: 'Account', exact: true }).click();
      await page.getByText('Your insights', { exact: true }).click();
    }
    await page.getByText('Activity overview', { exact: true }).waitFor();
    assert.equal(await page.getByRole('alert').count(), 0, `${role}: analytics read failed`);
    assert.equal(await page.getByRole('tab', { name: role === 'hero' ? 'Analytics' : 'Account', exact: true }).getAttribute('aria-selected'), 'true');
    await page.screenshot({ path: resolve(output, `${role}-7-days.png`) });
    for (const days of [30, 90]) {
      const tab = page.getByRole('tab', { name: `Last ${days} days`, exact: true });
      await tab.click();
      await page.getByText(`${days} days`, { exact: true }).waitFor();
      assert.equal(await tab.getAttribute('aria-selected'), 'true');
    }
    await page.screenshot({ path: resolve(output, `${role}-90-days.png`) });
    const refreshRead = page.waitForResponse(response => response.url().includes('/rest/v1/tasks?') && response.request().method() === 'GET');
    await page.getByRole('button', { name: 'Refresh analytics', exact: true }).click();
    await refreshRead;
    await page.getByRole('button', { name: 'Refresh analytics', exact: true }).waitFor({ state: 'visible' });
    await page.waitForFunction(() => document.querySelector('[aria-label="Refresh analytics"]')?.getAttribute('aria-disabled') !== 'true');
    assert.equal(await page.getByRole('alert').count(), 0);
    assert.deepEqual(errors, [], `${role}: browser errors`);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    assert.equal(overflow, false, `${role}: horizontal overflow`);
    console.log(`PASS ${role}: real sign-in, navigation, live analytics, period filters, refresh, 390px layout`);

    await page.setViewportSize({ width: 320, height: 780 });
    await page.screenshot({ path: resolve(output, `${role}-320px.png`) });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), false);
    console.log(`PASS ${role}: 320px layout`);
    await page.locator('[aria-pressed]').first().click();
    await page.waitForFunction(() => document.querySelector('[aria-pressed]')?.getAttribute('aria-pressed') === 'true');
    await page.getByText('How things stand', { exact: true }).scrollIntoViewIfNeeded();
    await page.screenshot({ path: resolve(output, `${role}-details.png`) });
    await page.getByText(role === 'hero' ? 'Your service mix' : 'Your go-to services', { exact: true }).scrollIntoViewIfNeeded();
    console.log(`PASS ${role}: chart selection and lower analytics panels`);
    await context.close();
  }
} finally {
  await browser.close();
}

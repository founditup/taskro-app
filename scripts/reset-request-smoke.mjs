import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const env = await readFile(resolve(root, 'apps/mobile/.env.local'), 'utf8');
const accounts = await readFile(resolve(root, 'outputs/taskro-accounts-2026-10-11.txt'), 'utf8');
const value = name => env.match(new RegExp(`^${name}=(.+)$`, 'm'))?.[1]?.trim();
const email = accounts.match(/Customer\nLogin: ([^\n]+)/)?.[1];
const url = value('EXPO_PUBLIC_SUPABASE_URL');
const key = value('EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY');
if (!email || !url || !key) throw new Error('Missing test account or public Supabase configuration.');
const redirect = 'https://www.taskro.co.in/onboarding/sign-in?mode=reset';
const response = await fetch(`${url}/auth/v1/recover?redirect_to=${encodeURIComponent(redirect)}`, {
  method: 'POST',
  headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ email }),
});
if (!response.ok) {
  const body = await response.json().catch(() => ({}));
  throw new Error(`Password reset request failed: HTTP ${response.status} ${body.msg ?? body.error ?? body.message ?? ''}`);
}
process.stdout.write(`Password reset request accepted (HTTP ${response.status}); email delivery and callback remain to be verified.\n`);

import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';

const output = new URL('../outputs/taskro-official-admin-2026-10-11.txt', import.meta.url);
if (existsSync(output)) throw new Error('Credential file already exists; refusing to create another account.');

const config = Object.fromEntries(readFileSync(new URL('../apps/mobile/.env.local', import.meta.url), 'utf8')
  .split(/\r?\n/).filter(line => /^[A-Z][A-Z0-9_]*=/.test(line))
  .map(line => { const at = line.indexOf('='); return [line.slice(0, at), line.slice(at + 1).replace(/^['"]|['"]$/g, '')]; }));
const supabase = createClient(config.EXPO_PUBLIC_SUPABASE_URL, config.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
const email = 'taskroofficial@gmail.com';
const password = randomBytes(30).toString('base64url');
const { data, error } = await supabase.auth.signUp({ email, password,
  options: { emailRedirectTo: 'https://taskro-admin.vercel.app/', data: { full_name: 'Taskro Official', role: 'customer' } } });
if (error) throw new Error(`Signup failed: ${error.message}`);
if (!data.user || data.user.identities?.length === 0) throw new Error('Signup did not create a new user.');
writeFileSync(output, `Taskro official super-admin credential. Keep private and rotate after first login.\nEmail: ${email}\nPassword: ${password}\nAdmin URL: https://taskro-admin.vercel.app/\nUser ID: ${data.user.id}\nEmail confirmed at signup: ${Boolean(data.user.email_confirmed_at)}\n`, { mode: 0o600, flag: 'wx' });
console.log(JSON.stringify({ userId: data.user.id, email, confirmed: Boolean(data.user.email_confirmed_at), session: Boolean(data.session), credentialFile: output.pathname }));

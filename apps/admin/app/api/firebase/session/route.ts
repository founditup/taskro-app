import { createHash } from 'node:crypto';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { createClient } from '@supabase/supabase-js';
import { requestedRole, verifiedFirebaseLogin } from '@/lib/firebase-identity';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const origins = new Set(['https://taskroapp-eta.vercel.app', 'https://taskro-app.vercel.app',
  'https://taskro-taskheroes.vercel.app', 'https://taskro.co.in', 'https://www.taskro.co.in', 'https://taskro-admin.vercel.app']);
function headersFor(request: Request) {
  const origin = request.headers.get('origin');
  const headers: Record<string, string> = { 'Cache-Control': 'no-store', Vary: 'Origin',
    'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Authorization, Content-Type' };
  if (origin && !origins.has(origin) && !/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)) return null;
  if (origin) headers['Access-Control-Allow-Origin'] = origin;
  return headers;
}
export async function OPTIONS(request: Request) {
  const headers = headersFor(request);
  return new Response(null, { status: headers ? 204 : 403, headers: headers ?? {} });
}

export async function POST(request: Request) {
  const headers = headersFor(request);
  if (!headers) return Response.json({ error: 'Origin not allowed' }, { status: 403 });
  const reply = (error: string, status: number) => Response.json({ error }, { status, headers });
  if (Number(request.headers.get('content-length') || 0) > 16000) return reply('Request too large', 413);
  let body: Record<string, unknown>;
  try {
    const raw = await request.text();
    if (raw.length > 16000) return reply('Request too large', 413);
    body = JSON.parse(raw);
    if (!body || typeof body !== 'object' || Array.isArray(body)) return reply('Invalid request', 400);
  } catch { return reply('Invalid request', 400); }
  if (typeof body.idToken !== 'string' || body.idToken.length < 40 || body.idToken.length > 12000) return reply('Firebase sign-in is required', 401);
  let role: 'customer' | 'hero';
  try { role = requestedRole(body.role); } catch { return reply('Choose Get Help or TaskHero to continue', 400); }
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publicKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!projectId || !url || !publicKey || !serviceKey || process.env.FIREBASE_AUTH_ENABLED !== 'true') {
    return reply('Google and phone sign-in are not available yet. Use email and password.', 503);
  }
  try {
    // Token verification uses Google's public certificates. No Firebase private key is exported.
    const app = getApps().find(item => item.name === 'taskro-auth') || initializeApp({ projectId }, 'taskro-auth');
    const login = verifiedFirebaseLogin(await getAuth(app).verifyIdToken(body.idToken));
    const options = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
    const admin = createClient(url, serviceKey, options);
    const client = createClient(url, publicKey, options);
    const lookup = await admin.rpc('firebase_identity_lookup', { p_uid: login.uid, p_email: login.email, p_phone: login.phone });
    if (lookup.error || !lookup.data) return reply('Account connection is temporarily unavailable', 503);
    const known = lookup.data as { linked_user_id: string | null; email_user_id: string | null; phone_user_id: string | null };
    let owner: string | null = null;
    const bearer = request.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1];
    if (bearer) {
      const authenticated = await client.auth.getUser(bearer);
      if (authenticated.error || !authenticated.data.user) return reply('Your Taskro session expired. Sign in again.', 401);
      owner = authenticated.data.user.id;
      if (known.linked_user_id && known.linked_user_id !== owner) return reply('This sign-in belongs to another account', 409);
      if (known.email_user_id && known.email_user_id !== owner) return reply('This Google email belongs to another Taskro account', 409);
    }
    let userId = known.linked_user_id || owner || known.email_user_id;
    if (login.phone && known.phone_user_id && known.phone_user_id !== userId) {
      return reply('Sign in with your existing email and password first, then link this phone from Account.', 409);
    }
    if (!userId) {
      const name = (typeof body.name === 'string' ? body.name.trim() : '') || login.name;
      if (name.length < 2 || name.length > 120) return reply('Enter your full name to finish creating your account', 422);
      // Phone-only identities do not acquire another person's email address.
      const email = login.email || `phone.${createHash('sha256').update(login.uid).digest('hex').slice(0, 40)}@taskro.invalid`;
      const created = await admin.auth.admin.createUser({ email, email_confirm: true,
        ...(login.phone ? { phone: login.phone, phone_confirm: true } : {}),
        user_metadata: { full_name: name, role, ...(login.phone ? { phone: login.phone } : {}) },
        app_metadata: { firebase_provider: login.phone ? 'phone' : 'google.com', internal_email: !login.email } });
      if (created.error || !created.data.user) return reply('Account creation could not finish. Please retry or use email sign-in.', 409);
      userId = created.data.user.id;
    }
    const profile = await admin.from('profiles').select('id,role,status,deleted_at').eq('id', userId).single();
    if (profile.error || !profile.data || profile.data.status !== 'active' || profile.data.deleted_at) return reply('This Taskro account is unavailable', 403);
    if (profile.data.role !== role) return reply(role === 'hero' ? 'Use a TaskHero account in this app' : 'Use a customer account in this app', 403);
    const binding = await admin.rpc('bind_firebase_identity', { p_uid: login.uid, p_user_id: userId });
    if (binding.error || binding.data !== userId) return reply('This sign-in could not be connected securely', 409);
    if (login.phone) {
      const phoneUpdate = await admin.from('profiles').update({ phone: login.phone }).eq('id', userId);
      if (phoneUpdate.error) return reply('This phone is already connected to an account', 409);
    }
    const user = await admin.auth.admin.getUserById(userId);
    let email = user.data.user?.email;
    if (user.error || !email) return reply('Your data session could not be opened', 503);
    if (login.email && email.endsWith('@taskro.invalid')) {
      const contact = await admin.auth.admin.updateUserById(userId, { email: login.email, email_confirm: true,
        app_metadata: { ...user.data.user?.app_metadata, internal_email: false } });
      if (contact.error) return reply('This email is already connected to an account', 409);
      email = login.email;
    }
    // generateLink does not send mail; this one-use verifier exchanges the verified
    // Firebase identity for the existing Supabase session used by RLS and realtime.
    const link = await admin.auth.admin.generateLink({ type: 'magiclink', email });
    if (link.error || !link.data.properties?.hashed_token) return reply('Your data session could not be opened', 503);
    const result = await client.auth.verifyOtp({ token_hash: link.data.properties.hashed_token, type: 'magiclink' });
    if (result.error || !result.data.session || result.data.user?.id !== userId) return reply('Your data session could not be verified', 503);
    return Response.json({ access_token: result.data.session.access_token, refresh_token: result.data.session.refresh_token,
      userId, expires_in: result.data.session.expires_in }, { headers });
  } catch {
    return reply('Sign-in could not be verified. Try Google or phone verification again.', 401);
  }
}

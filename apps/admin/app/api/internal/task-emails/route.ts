import { timingSafeEqual } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { deliverTaskEmails } from '@/lib/task-emails';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const actual = Buffer.from(request.headers.get('authorization') ?? '');
  const expected = Buffer.from(`Bearer ${secret}`);
  if (!secret || actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;
  if (process.env.TASK_EMAIL_DELIVERY_ENABLED !== 'true' || !url || !serviceKey || !apiKey || !from) {
    return Response.json({ error: 'Email delivery is not configured' }, { status: 503 });
  }
  const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  try {
    return Response.json(await deliverTaskEmails(db, { apiKey, from }));
  } catch {
    return Response.json({ error: 'Email queue unavailable' }, { status: 503 });
  }
}
export const POST = GET;

import { requireSupabase } from '../../lib/supabase';
import { rows, userId } from './live';

export type PaymentTask = {
  id: string; task_number: string; title: string; status: string;
  payment_method: string; customer_budget_paise: number | null;
};
export type PaymentRecord = {
  id: string; task_id: string; kind: string; status: string; amount_paise: number;
  captured_paise: number; refunded_paise: number; currency: string; captured_at: string | null;
};
export type PaymentSettings = {
  instructions: string; paymentUrl: string | null;
  upiQrPath: string | null; upiQrUrl: string | null; upiVpa: string | null; upiPayee: string | null; upiUri: string | null;
};
type SettingsRow = Record<string, unknown>;

function securePaymentLink(value: unknown): string | null {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const url = new URL(value.trim());
    return url.protocol === 'https:' && !!url.hostname && !url.username && !url.password ? url.toString() : null;
  } catch { return null; }
}

export function normalizeSettings(row: SettingsRow): PaymentSettings | null {
  if (row.is_active !== true || typeof row.instructions !== 'string' || !row.instructions.trim()) return null;
  const paymentUrl = securePaymentLink(row.payment_link);
  const upiVpa = typeof row.upi_vpa === 'string' && /^[A-Za-z0-9._-]+@[A-Za-z0-9.-]+$/.test(row.upi_vpa) ? row.upi_vpa : null;
  const upiPayee = typeof row.upi_payee === 'string' && row.upi_payee.trim() ? row.upi_payee.trim() : null;
  const upiUri = upiVpa && upiPayee ? `upi://pay?${new URLSearchParams({ pa: upiVpa, pn: upiPayee, cu: 'INR' }).toString()}` : null;
  const upiQrPath = typeof row.upi_qr_path === 'string' && /^company\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(png|jpg|webp)$/.test(row.upi_qr_path) ? row.upi_qr_path : null;
  return paymentUrl || upiUri || upiQrPath ? { upiQrPath, upiQrUrl: null, instructions: row.instructions.trim(), paymentUrl, upiVpa, upiPayee, upiUri } : null;
}

/** Amount comes from the owned task's agreed price, never from a URL parameter. */
export function taskUpiUri(settings: PaymentSettings, task: PaymentTask): string | null {
  const amount = Number(task.customer_budget_paise);
  if (task.payment_method !== 'online' || task.status !== 'payment_pending' || !Number.isSafeInteger(amount) || amount <= 0 || !settings.upiUri) return null;
  const uri = new URL(settings.upiUri);
  uri.searchParams.set('am', (amount / 100).toFixed(2));
  uri.searchParams.set('tn', `Taskro ${task.task_number}`.slice(0, 80));
  uri.searchParams.set('tr', task.id);
  return uri.toString();
}

export function missingSettingsSchema(error: { code?: string; message?: string }): boolean {
  return error.code === '42P01' || error.code === 'PGRST205' ||
    (error.code === 'PGRST200' && /offline_payment_settings/i.test(error.message ?? ''));
}

export function paymentVisibility(task: PaymentTask, records: PaymentRecord[]) {
  if (task.payment_method === 'cash') return ['cancelled', 'expired', 'failed', 'refunded'].includes(task.status)
    ? 'This cash booking is closed.' : 'Cash booking offer. Pay cash after the task is complete.';
  if (task.payment_method !== 'online') return 'Payment method unavailable.';
  const captured = isTaskPaid(task.id, records);
  if (captured) return task.status === 'payment_pending'
    ? 'Paid. Task approval is still pending.'
    : 'Paid. Your task payment is recorded.';
  if (task.status === 'payment_pending') return 'Awaiting admin payment confirmation. Sending money or opening a payment app does not confirm this booking.';
  if (['cancelled', 'expired', 'failed', 'refunded'].includes(task.status)) return 'This task is closed. No payment is recorded here.';
  return 'No completed online payment is recorded for this task.';
}

export function isTaskPaid(taskId: string, records: PaymentRecord[]) {
  return records.some(record => record.task_id === taskId && record.kind === 'task_charge' && record.status === 'captured');
}

export async function taskPaymentRecords(taskIds: string[]): Promise<PaymentRecord[]> {
  if (!taskIds.length) return [];
  return rows<PaymentRecord>(requireSupabase().from('payments')
    .select('id,task_id,kind,status,amount_paise,captured_paise,refunded_paise,currency,captured_at')
    .in('task_id', taskIds).eq('payer_id', await userId()).order('created_at', { ascending: false }));
}

export async function customerPayments(taskId?: string) {
  const client = requireSupabase();
  let query = client.from('tasks')
    .select('id,task_number,title,status,payment_method,customer_budget_paise')
    .eq('customer_id', await userId()).neq('status', 'draft');
  if (taskId) query = query.eq('id', taskId);
  const tasks = await rows<PaymentTask>(query.order('created_at', { ascending: false }).limit(30));
  const records = await taskPaymentRecords(tasks.map(task => task.id));
  if (!tasks.some(task => task.payment_method === 'online' && task.status === 'payment_pending')) {
    return { tasks, records, settings: null as PaymentSettings | null, settingsError: '' };
  }
  // Optional while the admin migration rolls out. RLS returns only active settings.
  const { data, error } = await client.from('offline_payment_settings')
    .select('is_active,instructions,payment_link,upi_vpa,upi_payee,upi_qr_path').eq('id', 1).maybeSingle();
  if (error && missingSettingsSchema(error)) return { tasks, records, settings: null, settingsError: '' };
  if (error) return { tasks, records, settings: null, settingsError: 'Payment instructions could not be loaded. Please try again.' };
  const settings = data ? normalizeSettings(data) : null;
  if (settings?.upiQrPath) {
    try {
      const signed = await client.storage.from('company-payment-qr').createSignedUrl(settings.upiQrPath, 300);
      if (signed.error || !signed.data?.signedUrl) throw new Error('QR unavailable');
      settings.upiQrUrl = signed.data.signedUrl;
    } catch {
      return { tasks, records, settings, settingsError: 'Company payment QR could not be loaded. Refresh payment details to retry.' };
    }
  }
  return { tasks, records, settings, settingsError: '' };
}

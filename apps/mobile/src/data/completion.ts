import { requireSupabase } from '../lib/supabase';

export type CompletionCodeStatus = {
  status: 'not_issued' | 'active' | 'expired' | 'locked' | 'verified';
  expires_at: string | null;
  attempts_remaining: number | null;
};
export type IssuedCompletionCode = { code: string; expires_at: string; retry_after_seconds: number };
export class CompletionCodeError extends Error {
  constructor(message: string, readonly retryAt: string | null = null) { super(message); }
}
function failure(row: Record<string, unknown>) {
  const messages: Record<string, string> = { rate_limited: 'Please wait before requesting another code.', locked: 'Code entry is locked. Wait until the lock ends or contact support.', invalid_code: 'Incorrect completion code. Please check with the customer.', expired_code: 'This code expired. Ask the customer for a new code.', code_required: 'Ask the customer to generate a completion code first.' };
  return new CompletionCodeError(messages[String(row.error)] ?? 'Completion was not confirmed. Refresh and try again.', typeof row.retry_at === 'string' && Number.isFinite(Date.parse(row.retry_at)) ? row.retry_at : null);
}
type RpcClient = { rpc: (name: string, args: Record<string, string | number>) => PromiseLike<{ data: unknown; error: { code?: string; message?: string } | null }> };
const stages = new Set(['awaiting_confirmation']);
export const canVerifyCompletion = (status: string) => stages.has(status);
export const isCompletionCode = (code: string) => /^\d{6}$/.test(code);
export function completionSecondsRemaining(expiresAt: string | null, now = Date.now()) {
  return expiresAt && Number.isFinite(Date.parse(expiresAt)) ? Math.max(0, Math.ceil((Date.parse(expiresAt) - now) / 1000)) : 0;
}
function record(value: unknown): Record<string, unknown> {
  const row = Array.isArray(value) && value.length === 1 ? value[0] : value;
  if (!row || typeof row !== 'object' || Array.isArray(row)) throw new Error('Completion service returned an invalid response. Refresh and try again.');
  return row as Record<string, unknown>;
}
function serviceError(error: { code?: string; message?: string }) {
  // Never echo a provider error that may include a submitted code or RPC arguments.
  if (error.code === '40001') return new Error('This task changed. Refresh before verifying completion.');
  if (['42501', '28000', 'PGRST301'].includes(error.code ?? '')) return new Error('Your session cannot access this task. Sign in again or contact support.');
  if (['PGRST202', '42883'].includes(error.code ?? '')) return new Error('Completion verification is not available yet. Please contact support.');
  return new Error('Unable to verify task completion right now. Refresh and try again.');
}
async function invoke(name: string, args: Record<string, string | number>, client: RpcClient) {
  const result = await client.rpc(name, args);
  if (result.error) throw serviceError(result.error);
  return record(result.data);
}
export async function getCompletionCodeStatus(taskId: string, client: RpcClient = requireSupabase()): Promise<CompletionCodeStatus> {
  const row = await invoke('task_completion_code_status', { p_task_id: taskId }, client);
  const statuses = ['not_issued', 'active', 'expired', 'locked', 'verified'];
  if (!statuses.includes(String(row.status))) throw new Error('Completion status is unavailable. Refresh and try again.');
  return {
    status: row.status as CompletionCodeStatus['status'],
    expires_at: typeof row.expires_at === 'string' && Number.isFinite(Date.parse(row.expires_at)) ? row.expires_at : null,
    attempts_remaining: typeof row.attempts_remaining === 'number' && Number.isInteger(row.attempts_remaining) && row.attempts_remaining >= 0 ? row.attempts_remaining : null,
  };
}
export async function issueCompletionCode(taskId: string, client: RpcClient = requireSupabase()): Promise<IssuedCompletionCode> {
  const row = await invoke('request_task_completion_code', { p_task_id: taskId }, client);
  if (row.ok !== true) throw failure(row);
  if (typeof row.code !== 'string' || !isCompletionCode(row.code) || typeof row.expires_at !== 'string' || completionSecondsRemaining(row.expires_at) <= 0) throw new Error('No valid completion code was issued. Refresh and try again.');
  return { code: row.code, expires_at: row.expires_at, retry_after_seconds: typeof row.retry_after_seconds === 'number' && Number.isFinite(row.retry_after_seconds) ? Math.max(0, row.retry_after_seconds) : 60 };
}
export async function verifyCompletionCode(taskId: string, code: string, expectedVersion: number, client: RpcClient = requireSupabase()): Promise<{ verified: boolean; error?: string; attempts_remaining?: number; retry_at?: string }> {
  if (!isCompletionCode(code)) throw new Error('Enter the 6-digit code shown in the customer’s app.');
  if (!Number.isInteger(expectedVersion) || expectedVersion < 0) throw new Error('Refresh this task before entering a completion code.');
  const row = await invoke('complete_task_with_code', { p_task_id: taskId, p_code: code, p_expected_version: expectedVersion }, client);
  if (typeof row.ok !== 'boolean') throw new Error('Completion could not be confirmed. Refresh the task before trying again.');
  if (!row.ok) return { verified: false, error: failure(row).message, ...(typeof row.attempts_remaining === 'number' ? { attempts_remaining: row.attempts_remaining } : {}), ...(typeof row.retry_at === 'string' ? { retry_at: row.retry_at } : {}) };
  const task = record(row.task);
  if (task.id !== taskId || task.status !== 'completed') throw new Error('Completion response did not match this task. Refresh before trying again.');
  return { verified: true };
}

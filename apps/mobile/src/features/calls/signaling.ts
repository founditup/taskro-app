import { requireSupabase } from '../../lib/supabase';

export type CallKind = 'voice' | 'video';
export type CallSession = {
  id: string; task_id: string; customer_id: string; hero_id: string; caller_id: string;
  kind: CallKind; status: string; created_at: string; answered_at: string | null; ended_at: string | null;
};
export type CallSignal = {
  id: number | string; call_id: string; sender_id: string; recipient_id: string;
  kind: 'offer' | 'answer' | 'candidate'; payload: unknown; created_at: string;
};

export const isUuid = (value: string): boolean =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);

export function otherParticipant(call: CallSession, userId: string): string {
  if (userId === call.customer_id) return call.hero_id;
  if (userId === call.hero_id) return call.customer_id;
  throw new Error('This call does not belong to your account.');
}

export function isOpen(call: CallSession): boolean {
  if (call.ended_at) return false;
  if (call.status === 'ringing') return Date.parse(call.created_at) > Date.now() - 2 * 60 * 1000;
  if (call.status === 'active') return !!call.answered_at && Date.parse(call.answered_at) > Date.now() - 2 * 60 * 60 * 1000;
  return false;
}

export async function getCall(callId: string): Promise<CallSession | null> {
  const { data, error } = await requireSupabase().from('call_sessions')
    .select('id,task_id,customer_id,hero_id,caller_id,kind,status,created_at,answered_at,ended_at')
    .eq('id', callId).maybeSingle();
  if (error) throw error;
  return data as CallSession | null;
}

export async function getOpenTaskCall(taskId: string): Promise<CallSession | null> {
  const { data, error } = await requireSupabase().from('call_sessions')
    .select('id,task_id,customer_id,hero_id,caller_id,kind,status,created_at,answered_at,ended_at')
    .eq('task_id', taskId).is('ended_at', null)
    .order('created_at', { ascending: false }).limit(5);
  if (error) throw error;
  return ((data as CallSession[] | null) ?? []).find(isOpen) ?? null;
}

export async function startTaskCall(taskId: string, kind: CallKind): Promise<CallSession> {
  const { data, error } = await requireSupabase().rpc('start_task_call', {
    p_task_id: taskId, p_kind: kind,
  });
  if (error) throw error;
  if (typeof data !== 'string' || !isUuid(data)) throw new Error('The call could not be created.');
  const call = await getCall(data);
  if (!call) throw new Error('The new call is not available yet.');
  return call;
}

export async function endTaskCall(callId: string): Promise<void> {
  const { error } = await requireSupabase().rpc('end_task_call', { p_call_id: callId });
  if (error) throw error;
}

export async function answerTaskCall(callId: string): Promise<void> {
  const { error } = await requireSupabase().rpc('answer_task_call', { p_call_id: callId });
  if (error) throw error;
}

export async function sendSignal(call: CallSession, senderId: string, kind: CallSignal['kind'], payload: object): Promise<void> {
  const recipientId = otherParticipant(call, senderId);
  const { error } = await requireSupabase().from('call_signals').insert({
    call_id: call.id, sender_id: senderId, recipient_id: recipientId, kind, payload,
  });
  if (error) throw error;
}

export async function getSignals(callId: string, recipientId: string, afterId?: string): Promise<CallSignal[]> {
  let query = requireSupabase().from('call_signals')
    .select('id,call_id,sender_id,recipient_id,kind,payload,created_at')
    .eq('call_id', callId).eq('recipient_id', recipientId)
    .order('id', { ascending: true }).limit(200);
  if (afterId) query = query.gt('id', afterId);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as CallSignal[];
}

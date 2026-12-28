import { requireSupabase } from '../../lib/supabase';
export type ConnectionCall = { id: string; connection_id: string; caller_id: string; caller_session: string; answer_session: string | null; kind: 'voice' | 'video'; status: 'ringing' | 'active' | 'declined' | 'ended'; created_at: string; answered_at: string | null; ended_at: string | null };
const columns = 'id,connection_id,caller_id,caller_session,answer_session,kind,status,created_at,answered_at,ended_at';
export async function readConnectionCall(id: string) {
  const result = await requireSupabase().from('connection_calls').select(columns).eq('id', id).maybeSingle();
  if (result.error) throw new Error(result.error.message);
  return result.data as ConnectionCall | null;
}
export async function pendingConnectionCalls(owner: string, connection?: string): Promise<ConnectionCall[]> {
  let query = requireSupabase().from('connection_calls').select(columns).eq('status', 'ringing').neq('caller_id', owner).gt('created_at', new Date(Date.now() - 60000).toISOString());
  if (connection) query = query.eq('connection_id', connection);
  const result = await query.order('created_at', { ascending: false }).limit(10);
  if (result.error) throw new Error(result.error.message);
  return result.data as ConnectionCall[];
}
export async function createConnectionCall(connection: string, kind: 'voice' | 'video', session: string): Promise<ConnectionCall> {
  const result = await requireSupabase().rpc('start_connection_call', { p_connection_id: connection, p_kind: kind, p_session: session });
  if (result.error) throw new Error(result.error.message);
  const call = await readConnectionCall(result.data as string);
  if (!call) throw new Error('The call could not be opened.');
  return call;
}
export async function answerConnectionCall(id: string, session: string) {
  const result = await requireSupabase().from('connection_calls').update({ status: 'active', answer_session: session }).eq('id', id).eq('status', 'ringing').select('id');
  if (result.error) throw new Error(result.error.message);
  if (!result.data?.length) throw new Error('This call was answered elsewhere or has ended.');
}
export async function finishConnectionCall(id: string, decline = false) {
  const result = await requireSupabase().from('connection_calls').update({ status: decline ? 'declined' : 'ended' }).eq('id', id).in('status', ['ringing', 'active']);
  if (result.error) throw new Error(result.error.message);
}

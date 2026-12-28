import { requireSupabase } from '../../lib/supabase';
import { viewer, type Connection } from './data';

export async function cancelPendingRequest(connection: Connection) {
  const me = await viewer('customer');
  if (connection.customer_id !== me.id || connection.status !== 'pending') throw new Error('Only your pending request can be cancelled.');
  const { data, error } = await requireSupabase().from('hero_connections').update({ status: 'declined' })
    .eq('id', connection.id).eq('customer_id', me.id).eq('status', 'pending').select('id');
  if (error) throw new Error(error.message);
  if (!data?.length) throw new Error('This request is no longer pending.');
}

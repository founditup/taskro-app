import { requireSupabase } from '../../lib/supabase';
import { viewer, type Role } from '../connections/data';
import { containsPhoneNumber } from '../connections/privacy';
import { taskChatPeople } from '../profile/people';

type Latest = { body: string | null; kind: string; created_at: string };
export type InboxItem = { id: string; type: 'connection' | 'task'; title: string; subtitle: string; preview: string; updated: string; avatar_path?: string | null | undefined; personName?: string | undefined; pending?: boolean };
export function previewMessage(message?: Latest) {
  if (!message) return 'Start a conversation';
  if (message.body) return containsPhoneNumber(message.body) ? 'Message · use in-app calls to stay in touch' : message.body;
  return message.kind === 'voice' ? 'Voice message' : message.kind === 'image' ? 'Photo' : ['video', 'file'].includes(message.kind) ? 'Video' : 'Task update';
}
export async function loadInbox(role: Role): Promise<InboxItem[]> {
  const me = await viewer(role), db = requireSupabase();
  if (me.status !== 'active') throw new Error('Use your active account to open chats.');
  const [direct, booked] = await Promise.all([
    db.from('hero_connections').select('id,customer_id,hero_id,status,created_at,direct_messages(body,kind,created_at)')
      .eq(role === 'hero' ? 'hero_id' : 'customer_id', me.id).in('status', ['pending', 'accepted'])
      .order('created_at', { referencedTable: 'direct_messages', ascending: false }).limit(1, { referencedTable: 'direct_messages' }).order('created_at', { ascending: false }).limit(100),
    db.from('conversations').select('id,task_id,created_at,closed_at,messages(body,kind,created_at)')
      .is('messages.deleted_at', null).order('created_at', { referencedTable: 'messages', ascending: false }).limit(1, { referencedTable: 'messages' }).order('created_at', { ascending: false }).limit(100),
  ]);
  if (direct.error || booked.error) throw new Error(direct.error?.message || booked.error?.message);
  const connections = direct.data || [], conversations = booked.data || [];
  const ids = [...new Set(connections.map(row => role === 'hero' ? row.customer_id : row.hero_id))];
  const [people, tasks] = await Promise.all([
    ids.length ? db.from('profiles').select('id,full_name,avatar_path').in('id', ids) : Promise.resolve({ data: [], error: null }),
    conversations.length ? db.from('tasks').select('id,title,task_number').in('id', conversations.map(row => row.task_id)).eq(role === 'hero' ? 'assigned_hero_id' : 'customer_id', me.id) : Promise.resolve({ data: [], error: null }),
  ]);
  if (people.error || tasks.error) throw new Error(people.error?.message || tasks.error?.message);
  const taskPeople = await taskChatPeople((tasks.data || []).map(task => task.id));
  const result: InboxItem[] = connections.map(row => {
    const latest = row.direct_messages?.[0] as Latest | undefined;
    const other = people.data?.find(person => person.id === (role === 'hero' ? row.customer_id : row.hero_id));
    return { id: row.id, type: 'connection', title: other?.full_name || (role === 'hero' ? 'Customer' : 'TaskHero'), avatar_path: other?.avatar_path, pending: row.status === 'pending', subtitle: row.status === 'pending' ? 'Enquiry · awaiting acceptance' : 'Direct chat · scope, quotes & calls', preview: row.status === 'pending' ? (role === 'hero' ? 'New customer enquiry · review and accept to chat' : 'Request sent · chat opens when the TaskHero accepts') : previewMessage(latest), updated: latest?.created_at || row.created_at };
  });
  for (const row of conversations) {
    const task = tasks.data?.find(task => task.id === row.task_id);
    if (!task) continue;
    const latest = row.messages?.[0] as Latest | undefined;
    const person = taskPeople.find(person => person.task_id === task.id);
    result.push({ id: row.id, type: 'task', title: task.title, personName: person?.full_name, avatar_path: person?.avatar_path, subtitle: `${task.task_number}${row.closed_at ? ' · Archived' : ' · Booked task'}`, preview: previewMessage(latest), updated: latest?.created_at || row.created_at });
  }
  return result.sort((a, b) => Date.parse(b.updated) - Date.parse(a.updated) || a.id.localeCompare(b.id));
}

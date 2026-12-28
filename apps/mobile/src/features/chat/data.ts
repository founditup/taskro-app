import { requireSupabase } from '../../lib/supabase';
import { getOpenTaskCall } from '../calls/signaling';
import { CHAT_BUCKET, uploadChatAttachment, type ChatAttachment } from './attachments';
import { taskChatPeople } from '../profile/people';

export type ChatRole = 'customer' | 'hero';
export type Conversation = { id: string; task_id: string; closed_at: string | null };
export type ChatTask = { id: string; title: string; task_number: string; customer_id: string; assigned_hero_id: string | null; status: string };
export type ChatMessage = { id: number; sender_id: string | null; kind: string; body: string | null; attachment_path: string | null; created_at: string; attachmentUrl?: string; attachmentError?: string };
type Access = { can_chat: boolean; can_call: boolean; reason: string | null };
type Hero = { bio: string | null; verification_badge: boolean; rating_average: number; rating_count: number; completed_tasks: number };
async function rows<T>(query: PromiseLike<{ data: unknown; error: { message: string } | null }>) {
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data ?? []) as T[];
}
async function viewer(role: ChatRole) {
  const client = requireSupabase();
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) throw new Error('Sign in to open task messages.');
  const [profile] = await rows<{ role: string; status: string }>(client.from('profiles').select('role,status').eq('id', data.user.id));
  if (profile?.role !== role || profile.status !== 'active') throw new Error('Use your active account to open this conversation.');
  return data.user.id;
}
const signed = new Map<string, { url: string; expires: number }>();
async function withAttachment(message: ChatMessage, owner: string): Promise<ChatMessage> {
  if (!message.attachment_path || !['image', 'voice', 'file'].includes(message.kind)) return message;
  const key = `${owner}:${message.attachment_path}`;
  const cached = signed.get(key);
  if (cached && cached.expires > Date.now() + 30000) return { ...message, attachmentUrl: cached.url };
  const { data, error } = await requireSupabase().storage.from(CHAT_BUCKET).createSignedUrl(message.attachment_path, 300);
  if (error || !data?.signedUrl) return { ...message, attachmentError: 'This attachment could not be opened. Refresh to try again.' };
  signed.set(key, { url: data.signedUrl, expires: Date.now() + 300000 });
  return { ...message, attachmentUrl: data.signedUrl };
}

export async function loadTaskChat(role: ChatRole, taskId?: string, conversationId?: string) {
  const owner = await viewer(role);
  const client = requireSupabase();
  let query = client.from('conversations').select('id,task_id,closed_at');
  if (taskId) query = query.eq('task_id', taskId);
  const conversations = await rows<Conversation>(query.order('created_at', { ascending: false }).limit(100));
  const tasks = conversations.length ? await rows<ChatTask>(client.from('tasks').select('id,title,task_number,customer_id,assigned_hero_id,status').in('id', conversations.map(item => item.task_id)).eq(role === 'customer' ? 'customer_id' : 'assigned_hero_id', owner)) : [];
  const visible = conversations.filter(item => tasks.some(task => task.id === item.task_id));
  const current = visible.find(item => item.id === conversationId) ?? (!conversationId && taskId ? visible[0] : undefined);
  const task = tasks.find(item => item.id === current?.task_id);
  const empty = { owner, conversations: visible, tasks, current: undefined as Conversation | undefined, task: undefined as ChatTask | undefined, messages: [] as ChatMessage[], participant: { name: role === 'hero' ? 'Customer' : 'TaskHero', role: role === 'hero' ? 'customer' as const : 'hero' as const }, access: { can_chat: false, can_call: false, reason: 'Choose a task conversation.' } as Access, incoming: null as Awaited<ReturnType<typeof getOpenTaskCall>> };
  if (!current || !task) return empty;
  const [messages, accessResult] = await Promise.all([
    rows<ChatMessage>(client.from('messages').select('id,sender_id,kind,body,attachment_path,created_at').eq('conversation_id', current.id).is('deleted_at', null).order('created_at', { ascending: false }).limit(200)),
    client.rpc('task_communication_access', { p_task_id: task.id }),
  ]);
  if (accessResult.error) throw new Error(accessResult.error.message);
  const access = accessResult.data as Access;
  let name = role === 'hero' ? 'Customer' : 'TaskHero';
  let stats: Hero | undefined;
  const partner = (await taskChatPeople([task.id]))[0];
  if (partner) name = partner.full_name;
  if (role === 'hero') {
    if (!partner) throw new Error('Your task partner profile could not load.');
  } else if (task.assigned_hero_id) {
    const [profiles, heroes] = await Promise.all([
      rows<{ full_name: string }>(client.from('profiles').select('full_name').eq('id', task.assigned_hero_id)),
      rows<Hero>(client.from('hero_profiles').select('bio,verification_badge,rating_average,rating_count,completed_tasks').eq('user_id', task.assigned_hero_id)),
    ]);
    name = profiles[0]?.full_name || name; stats = heroes[0];
  }
  const incoming = access.can_call ? await getOpenTaskCall(task.id) : null;
  return { ...empty, current, task, access, incoming, messages: await Promise.all(messages.reverse().map(item => withAttachment(item, owner))), participant: { name, avatar_path: partner?.avatar_path, role: role === 'hero' ? 'customer' as const : 'hero' as const, bio: stats?.bio, verified: stats?.verification_badge, rating: stats?.rating_average, ratingCount: stats?.rating_count, completedTasks: stats?.completed_tasks } };
}

export async function sendTaskMessage(input: { role: ChatRole; owner: string; conversationId: string; id: string; body: string; attachment: ChatAttachment | null }) {
  const owner = await viewer(input.role);
  if (owner !== input.owner) throw new Error('Your session changed. Reopen this conversation.');
  const body = input.body.trim();
  if ((!body && !input.attachment) || body.length > 5000) throw new Error('Add a message or attachment. Messages can be up to 5,000 characters.');
  const client = requireSupabase();
  const kind = input.attachment?.kind === 'video' ? 'file' : input.attachment?.kind ?? 'text';
  const existing = await rows<{ id: number; sender_id: string; body: string | null; kind: string }>(client.from('messages').select('id,sender_id,body,kind').eq('conversation_id', input.conversationId).eq('client_message_id', input.id));
  if (existing.length) {
    if (existing[0]?.sender_id === owner && existing[0].body === (body || null) && existing[0].kind === kind) return;
    throw new Error('The earlier message was already sent. Refresh before sending an edited version.');
  }
  const attachment_path = input.attachment ? await uploadChatAttachment(input.attachment, owner, input.conversationId, input.id) : null;
  const { error } = await client.from('messages').insert({ conversation_id: input.conversationId, sender_id: owner, kind, body: body || null, attachment_path, client_message_id: input.id });
  if (error) throw new Error('Message could not be sent. Your draft is saved on this screen; try again.');
}

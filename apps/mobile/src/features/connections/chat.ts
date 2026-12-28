import { requireSupabase } from '../../lib/supabase';
import { attachmentFormat, messageId, validateImageBytes } from '../chat/attachments';
import { containsPhoneNumber, validatePeerText } from './privacy';

const BUCKET = 'connection-chat-media';
export type ConnectionMessage = { id: string; connection_id: string; sender_id: string; body: string; kind: 'text' | 'voice' | 'image' | 'video'; attachment_path: string | null; attachment_mime: string | null; created_at: string; url?: string; mediaError?: string };
export type ConnectionAttachment = { id: string; blob: Blob; kind: 'image' | 'voice' | 'video'; mime: string; extension: string; preview: string };
const cache = new Map<string, { url: string; expires: number }>();

export function prepareConnectionAttachment(blob: Blob): ConnectionAttachment {
  const format = attachmentFormat(blob.type, blob.size);
  return { id: messageId(), blob, ...format, preview: URL.createObjectURL(blob) };
}
export async function loadConnectionMessages(connectionId: string): Promise<ConnectionMessage[]> {
  const result = await requireSupabase().from('direct_messages')
    .select('id,connection_id,sender_id,body,kind,attachment_path,attachment_mime,created_at')
    .eq('connection_id', connectionId).order('created_at', { ascending: false }).order('id', { ascending: false }).limit(200);
  if (result.error) throw new Error(result.error.message);
  return await Promise.all((result.data || []).reverse().map(async row => {
    const message = row as ConnectionMessage;
    if (containsPhoneNumber(message.body)) message.body = '[Phone number hidden. Use in-app calls.]';
    if (message.attachment_path) {
      try {
        const stored = cache.get(message.attachment_path);
        if (stored && stored.expires > Date.now()) message.url = stored.url;
        else {
          const signed = await requireSupabase().storage.from(BUCKET).createSignedUrl(message.attachment_path, 300);
          if (signed.error || !signed.data?.signedUrl) throw new Error('Attachment unavailable.');
          message.url = signed.data.signedUrl;
          cache.set(message.attachment_path, { url: message.url, expires: Date.now() + 240000 });
          if (cache.size > 300) cache.delete(cache.keys().next().value!);
        }
      } catch { message.mediaError = 'This attachment could not load. Refresh the conversation to retry.'; }
    }
    return message;
  }));
}
export async function sendConnectionMessage(input: { connectionId: string; owner: string; id: string; text: string; attachment: ConnectionAttachment | null }) {
  const db = requireSupabase();
  const auth = await db.auth.getUser();
  if (auth.error || auth.data.user?.id !== input.owner) throw new Error('Your session changed. Reopen this chat.');
  const body = input.text.trim();
  if (body) validatePeerText(body);
  if (!body && !input.attachment) throw new Error('Write a message or add an attachment.');
  let attachment_path: string | null = null;
  if (input.attachment) {
    const file = input.attachment;
    attachmentFormat(file.mime, file.blob.size);
    const bytes = await file.blob.arrayBuffer();
    if (file.kind === 'image') validateImageBytes(new Uint8Array(bytes), file.mime);
    attachment_path = `${input.owner}/${input.connectionId}/${input.id}.${file.extension}`;
    const bucket = db.storage.from(BUCKET);
    const uploaded = await bucket.upload(attachment_path, bytes, { contentType: file.mime, upsert: false });
    if (uploaded.error) {
      const existing = await bucket.info(attachment_path);
      if (existing.error || Number(existing.data.size) !== bytes.byteLength || existing.data.contentType !== file.mime) throw new Error('Attachment upload failed. Your message has not been sent; please retry.');
    }
  }
  const result = await db.from('direct_messages').insert({ id: input.id, connection_id: input.connectionId, sender_id: input.owner,
    client_message_id: input.id, body, kind: input.attachment?.kind || 'text', attachment_path, attachment_mime: input.attachment?.mime || null });
  if (result.error?.code === '23505') {
    const existing = await db.from('direct_messages').select('body,kind,attachment_path,attachment_mime').eq('connection_id', input.connectionId).eq('sender_id', input.owner).eq('client_message_id', input.id).single();
    if (existing.error || existing.data.body !== body || existing.data.kind !== (input.attachment?.kind || 'text') || existing.data.attachment_path !== attachment_path || existing.data.attachment_mime !== (input.attachment?.mime || null)) throw new Error('Message could not be confirmed. Reopen the conversation before retrying.');
  }
  if (result.error && result.error.code !== '23505') {
    if (result.error.message.includes('direct_messages_contact_check')) throw new Error('Keep contact in Taskro. Phone numbers cannot be shared in text messages.');
    throw new Error(result.error.message);
  }
}

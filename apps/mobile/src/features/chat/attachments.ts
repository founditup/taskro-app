import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { Platform } from 'react-native';
import { requireSupabase } from '../../lib/supabase';

export const CHAT_BUCKET = 'task-chat-media';
export const CHAT_MAX_BYTES = 10 * 1024 * 1024;
const formats: Record<string, { extension: string; kind: 'image' | 'voice' | 'video' }> = {
  'video/mp4': { extension: 'mp4', kind: 'video' }, 'video/webm': { extension: 'webm', kind: 'video' },
  'image/jpeg': { extension: 'jpg', kind: 'image' }, 'image/png': { extension: 'png', kind: 'image' },
  'image/webp': { extension: 'webp', kind: 'image' }, 'audio/mpeg': { extension: 'mp3', kind: 'voice' },
  'audio/mp4': { extension: 'm4a', kind: 'voice' }, 'audio/wav': { extension: 'wav', kind: 'voice' },
  'audio/ogg': { extension: 'ogg', kind: 'voice' }, 'audio/webm': { extension: 'webm', kind: 'voice' },
  'audio/aac': { extension: 'aac', kind: 'voice' },
};
export type ChatAttachment = { id: string; asset: DocumentPicker.DocumentPickerAsset; mime: string; extension: string; kind: 'image' | 'voice' | 'video' };
export const messageId = () => globalThis.crypto?.randomUUID?.() ?? 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, char => { const n = Math.floor(Math.random() * 16); return (char === 'x' ? n : (n & 3) | 8).toString(16); });

export function attachmentFormat(mime: string, size: number | undefined) {
  const raw = mime.toLowerCase().split(';')[0]?.trim() || '';
  const canonical = raw === 'audio/x-m4a' ? 'audio/mp4' : raw === 'audio/x-wav' ? 'audio/wav' : raw === 'image/jpg' ? 'image/jpeg' : raw;
  const format = formats[canonical];
  if (!format) throw new Error('Choose a JPG, PNG or WebP photo, MP4 or WebM video, or a supported audio file.');
  if (size !== undefined && (!Number.isSafeInteger(size) || size <= 0 || size > CHAT_MAX_BYTES)) throw new Error('Choose a nonempty file up to 10 MB.');
  return { ...format, mime: canonical };
}

export async function pickChatAttachment(kind: 'image' | 'voice' | 'video'): Promise<ChatAttachment | null> {
  const picked = await DocumentPicker.getDocumentAsync({ type: Object.keys(formats).filter(mime => formats[mime]?.kind === kind).concat(kind === 'voice' ? ['audio/x-m4a', 'audio/x-wav'] : []), multiple: false, copyToCacheDirectory: true });
  if (picked.canceled || !picked.assets[0]) return null;
  const asset = picked.assets[0];
  const format = attachmentFormat(asset.mimeType || asset.file?.type || '', asset.size ?? asset.file?.size);
  if (format.kind !== kind) throw new Error(`Choose ${kind === 'image' ? 'a photo' : kind === 'video' ? 'a video' : 'an audio file'}.`);
  return { id: messageId(), asset, ...format };
}

export function validateImageBytes(bytes: Uint8Array, mime: string) {
  const jpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const png = bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a;
  const webp = bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50;
  if (!(mime === 'image/jpeg' && jpeg || mime === 'image/png' && png || mime === 'image/webp' && webp)) throw new Error('This file is not a valid supported photo. Choose a JPG, PNG or WebP image.');
}

export async function uploadChatAttachment(attachment: ChatAttachment, owner: string, conversation: string, id: string) {
  const { data: auth, error: authError } = await requireSupabase().auth.getUser();
  if (authError || auth.user?.id !== owner) throw new Error('Your session changed. Reopen this conversation.');
  const bytes = Platform.OS === 'web' && attachment.asset.file ? await attachment.asset.file.arrayBuffer() : await new File(attachment.asset.uri).arrayBuffer();
  const format = attachmentFormat(attachment.mime, bytes.byteLength);
  if (format.kind === 'image') validateImageBytes(new Uint8Array(bytes), attachment.mime);
  const path = `${owner}/${conversation}/${id}.${attachment.extension}`;
  const bucket = requireSupabase().storage.from(CHAT_BUCKET);
  const uploaded = await bucket.upload(path, bytes, { contentType: attachment.mime, upsert: false });
  if (uploaded.error) {
    const info = await bucket.info(path);
    if (info.error || Number(info.data.size) !== bytes.byteLength || info.data.contentType !== attachment.mime) throw new Error('File upload failed. Please try again.');
  }
  return path;
}

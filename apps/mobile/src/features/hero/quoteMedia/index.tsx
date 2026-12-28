import { createElement, useState } from 'react';
import { Platform, Text, View } from 'react-native';
import type { DocumentPickerAsset } from 'expo-document-picker';
import { File } from 'expo-file-system';
import WebView from 'react-native-webview';
import { requireSupabase } from '../../../lib/supabase';

export type TaskMedia = { id: string; task_id: string; kind: string; storage_path: string; mime_type: string; size_bytes: number };
export type QuoteMedia = { id: string; quote_id: string; storage_path: string; mime_type: string; size_bytes: number };
export type PlayableMedia = { id: string; kind: 'audio' | 'video'; url: string };

const TASK_BUCKET = 'task-request-media';
const QUOTE_BUCKET = 'quote-proposal-audio';
const SIGNED_SECONDS = 3600;
const MAX_AUDIO_BYTES = 10 * 1024 * 1024;
const AUDIO_TYPES: Record<string, string> = { mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav', ogg: 'audio/ogg', opus: 'audio/ogg', webm: 'audio/webm', aac: 'audio/aac' };
const signedCache = new Map<string, { url: string; expiresAt: number }>();

function mediaKind(kind: string, mime: string): 'audio' | 'video' | null {
  if (kind === 'audio' || mime.startsWith('audio/')) return 'audio';
  if (kind === 'video' || mime.startsWith('video/')) return 'video';
  return null;
}

async function sign(bucket: string, id: string, kind: 'audio' | 'video', path: string): Promise<PlayableMedia> {
  const cacheKey = `${bucket}/${path}`;
  const cached = signedCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now() + 60_000) return { id, kind, url: cached.url };
  const { data, error } = await requireSupabase().storage.from(bucket).createSignedUrl(path, SIGNED_SECONDS);
  if (error || !data?.signedUrl) throw new Error(error?.message || 'Could not open media.');
  signedCache.set(cacheKey, { url: data.signedUrl, expiresAt: Date.now() + SIGNED_SECONDS * 1000 });
  return { id, kind, url: data.signedUrl };
}

export async function taskMedia(taskId: string): Promise<PlayableMedia[]> {
  const { data, error } = await requireSupabase().from('task_media').select('id,task_id,kind,storage_path,mime_type,size_bytes').eq('task_id', taskId).order('created_at');
  if (error) throw new Error(error.message);
  return Promise.all(((data ?? []) as TaskMedia[]).flatMap(item => {
    const kind = mediaKind(item.kind, item.mime_type);
    return kind ? [sign(TASK_BUCKET, item.id, kind, item.storage_path)] : [];
  }));
}

export async function quoteMedia(quoteIds: string[]): Promise<Record<string, PlayableMedia>> {
  if (!quoteIds.length) return {};
  const { data, error } = await requireSupabase().from('quote_media').select('id,quote_id,storage_path,mime_type,size_bytes').in('quote_id', quoteIds);
  if (error) throw new Error(error.message);
  const entries = await Promise.all(((data ?? []) as QuoteMedia[]).map(async item => [item.quote_id, await sign(QUOTE_BUCKET, item.id, 'audio', item.storage_path)] as const));
  return Object.fromEntries(entries);
}

export function validateQuoteAudio(asset: DocumentPickerAsset): { extension: string; mime: string } {
  const extension = asset.name.split('.').pop()?.toLowerCase() || '';
  const contentType = AUDIO_TYPES[extension];
  const reportedTypes = [asset.mimeType, asset.file?.type].filter((value): value is string => !!value).map(value => value.toLowerCase().split(';')[0]?.trim());
  if (!contentType || !reportedTypes.length || reportedTypes.some(mime => mime !== contentType && !(extension === 'm4a' && mime === 'audio/x-m4a') && !(extension === 'wav' && mime === 'audio/x-wav'))) throw new Error('Choose an MP3, M4A, WAV, OGG, WebM or AAC audio file with a supported audio MIME type.');
  const size = asset.size ?? asset.file?.size;
  if (size !== undefined && (!Number.isSafeInteger(size) || size < 1 || size > MAX_AUDIO_BYTES)) throw new Error('Audio must be between 1 byte and 10 MB.');
  return { extension, mime: contentType };
}

export async function uploadQuoteAudio(asset: DocumentPickerAsset, quoteId: string, uploadedBy: string, mediaId: string): Promise<void> {
  const { extension, mime } = validateQuoteAudio(asset);
  const bytes = Platform.OS === 'web' && asset.file ? await asset.file.arrayBuffer() : await new File(asset.uri).arrayBuffer();
  if (!bytes.byteLength || bytes.byteLength > MAX_AUDIO_BYTES) throw new Error('Audio must be between 1 byte and 10 MB.');
  const path = `${uploadedBy}/${quoteId}/${mediaId}.${extension}`;
  const client = requireSupabase();
  const existing = await client.from('quote_media').select('id,quote_id,uploaded_by,storage_path,mime_type,size_bytes').eq('quote_id', quoteId).maybeSingle();
  if (existing.error) throw new Error(existing.error.message);
  if (existing.data) {
    if (existing.data.id === mediaId && existing.data.storage_path === path && existing.data.uploaded_by === uploadedBy && existing.data.mime_type === mime && Number(existing.data.size_bytes) === bytes.byteLength) return;
    throw new Error('This quote already has an audio proposal. Refresh to hear it.');
  }
  const upload = await client.storage.from(QUOTE_BUCKET).upload(path, bytes, { contentType: mime, upsert: false });
  if (upload.error) {
    // A response can be lost after Storage committed the file. Verify the exact
    // path before continuing with metadata; Storage may report 400 or 409.
    const info = await client.storage.from(QUOTE_BUCKET).info(path);
    if (info.error || info.data.size !== bytes.byteLength || info.data.contentType !== mime) throw new Error(upload.error.message);
  }
  const result = await client.from('quote_media').insert({ id: mediaId, quote_id: quoteId, uploaded_by: uploadedBy, storage_path: path, mime_type: mime, size_bytes: bytes.byteLength });
  if (result.error) {
    if (result.error.code !== '23505') throw new Error(result.error.message);
    const confirmed = await client.from('quote_media').select('id,storage_path,uploaded_by,mime_type,size_bytes').eq('quote_id', quoteId).maybeSingle();
    if (confirmed.error || confirmed.data?.id !== mediaId || confirmed.data.storage_path !== path || confirmed.data.uploaded_by !== uploadedBy || confirmed.data.mime_type !== mime || Number(confirmed.data.size_bytes) !== bytes.byteLength) throw new Error(result.error.message);
  }
}

export function MediaPlayer({ media, label }: { media: PlayableMedia; label: string }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  if (failedUrl === media.url) return <Text accessibilityRole="alert">{label} could not be played. Refresh to get a new link.</Text>;
  if (Platform.OS === 'web') return <View accessible accessibilityLabel={label} style={{ width: '100%' }}>
    {createElement(media.kind, { src: media.url, controls: true, preload: 'none', onError: () => setFailedUrl(media.url), style: { width: '100%', maxHeight: 260 } })}
  </View>;
  const escapedUrl = media.url.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
  const html = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;background:#fff"><${media.kind} controls playsinline preload="none" src="${escapedUrl}" onerror="window.ReactNativeWebView.postMessage('media-error')" style="width:100%;height:${media.kind === 'video' ? '220' : '60'}px"></${media.kind}></body></html>`;
  return <WebView accessibilityLabel={label} originWhitelist={['*']} source={{ html }} scrollEnabled={false} allowsInlineMediaPlayback mediaPlaybackRequiresUserAction onError={() => setFailedUrl(media.url)} onMessage={event => { if (event.nativeEvent.data === 'media-error') setFailedUrl(media.url); }} style={{ width: '100%', height: media.kind === 'video' ? 230 : 70 }} />;
}

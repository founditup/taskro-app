import * as DocumentPicker from 'expo-document-picker';
import { Platform } from 'react-native';
import { File as NativeFile, Paths } from 'expo-file-system';
import type { ChatAttachment } from '../chat/attachments';
import { bookingFile, deleteBookingFile } from './bookingFiles';
import { requireSupabase } from '../../lib/supabase';
import { userId, uuid } from './live';
import { saveDraft, type Draft } from './draft';

const BUCKET = 'task-request-media';
const MAX_BYTES = 25 * 1024 * 1024;
const TYPES: Record<string, { kind: 'audio' | 'video'; extension: string }> = {
    'audio/mpeg': { kind: 'audio', extension: 'mp3' },
    'audio/mp4': { kind: 'audio', extension: 'm4a' },
    'audio/x-m4a': { kind: 'audio', extension: 'm4a' },
    'audio/aac': { kind: 'audio', extension: 'aac' },
    'audio/wav': { kind: 'audio', extension: 'wav' },
    'audio/x-wav': { kind: 'audio', extension: 'wav' },
    'audio/ogg': { kind: 'audio', extension: 'ogg' },
    'audio/webm': { kind: 'audio', extension: 'webm' },
    'video/mp4': { kind: 'video', extension: 'mp4' },
    'video/quicktime': { kind: 'video', extension: 'mov' },
    'video/webm': { kind: 'video', extension: 'webm' },
};

export type TaskMediaAttachment = {
    id: string;
    name: string;
    uri: string;
    mimeType: string;
    sizeBytes: number;
    kind: 'audio' | 'video';
    purpose?: 'title' | 'description';
    uploaded?: boolean;
    recorded?: boolean;
};

// Files are persisted separately from JSON draft metadata and restored on load.
const webFiles = new Map<string, File>();

export function mediaFileAvailable(media: TaskMediaAttachment) {
    return Platform.OS === 'web' ? webFiles.has(media.id) : new NativeFile(media.uri).exists;
}

export function forgetMediaFile(media?: TaskMediaAttachment) {
    if (media) webFiles.delete(media.id);
}

export function draftMedia(draft: Pick<Draft, 'media' | 'recordings'>) {
    return [...(draft.media ? [draft.media] : []), ...(draft.recordings ?? [])];
}

export async function restoreTaskMedia(draft: Draft) {
    if (Platform.OS !== 'web') return;
    for (const media of draftMedia(draft)) {
        if (media.recorded || media.uploaded || webFiles.has(media.id)) continue;
        const file = await bookingFile(media.id);
        if (file) { webFiles.set(media.id, file); media.uri = URL.createObjectURL(file); }
    }
}

export async function recordingTaskMedia(file: ChatAttachment, purpose: 'title' | 'description'): Promise<TaskMediaAttachment> {
    const type = TYPES[file.mime];
    const size = file.asset.size ?? file.asset.file?.size;
    if (!type || type.kind !== 'audio' || !size || size > MAX_BYTES) throw new Error('Record a nonempty audio note up to 25 MB.');
    const media: TaskMediaAttachment = { id: file.id, name: `Task ${purpose}.${type.extension}`, uri: file.asset.uri, mimeType: file.mime, sizeBytes: size, kind: 'audio', purpose };
    if (Platform.OS === 'web') {
        if (!file.asset.file) throw new Error('Recording file unavailable. Please record again.');
        await bookingFile(media.id, file.asset.file);
        webFiles.set(media.id, file.asset.file);
    } else {
        const target = new NativeFile(Paths.document, `booking-${media.id}.${type.extension}`);
        new NativeFile(file.asset.uri).copy(target);
        media.uri = target.uri;
    }
    return media;
}

function mediaPath(draft: Draft, taskId: string, media: TaskMediaAttachment, extension: string) {
    return `${draft.owner}/${taskId}/${media.id}${media.purpose ? `-${media.purpose}` : ''}.${extension}`;
}

export async function clearTaskMedia(draft: Draft, id = draft.media?.id) {
    const media = draftMedia(draft).find(item => item.id === id);
    if (!media) return;
    if (media.recorded) throw new Error('This attachment is already saved with the task.');
    if (media.uploaded && draft.taskId) {
        if (await userId() !== draft.owner) throw new Error('Sign in with the account that created this draft.');
        const type = TYPES[media.mimeType];
        if (!type) throw new Error('Unable to remove this attachment.');
        const removed = await requireSupabase().storage.from(BUCKET).remove([mediaPath(draft, draft.taskId, media, type.extension)]);
        if (removed.error) throw new Error(`Unable to remove uploaded attachment: ${removed.error.message}`);
    }
    if (draft.media?.id === media.id) delete draft.media;
    draft.recordings = (draft.recordings ?? []).filter(item => item.id !== media.id);
    await saveDraft(draft);
    forgetMediaFile(media);
    if (Platform.OS === 'web') await deleteBookingFile(media.id);
}

export async function pickTaskMedia(): Promise<TaskMediaAttachment | null> {
    const picked = await DocumentPicker.getDocumentAsync({ type: Object.keys(TYPES), copyToCacheDirectory: true, multiple: false, base64: false });
    if (picked.canceled) return null;
    const asset = picked.assets[0];
    if (!asset) throw new Error('No file was selected. Please try again.');
    const rawMimeType = asset.mimeType?.toLowerCase().split(';')[0]?.trim() ?? '';
    const mimeType = rawMimeType === 'audio/x-wav' ? 'audio/wav' : rawMimeType === 'audio/x-m4a' ? 'audio/mp4' : rawMimeType;
    const type = TYPES[mimeType];
    if (!type) throw new Error('Choose a supported audio or video file (MP3, M4A, AAC, WAV, OGG, WebM, MP4, or MOV).');
    const webFile = Platform.OS === 'web' ? asset.file : undefined;
    let size = asset.size ?? webFile?.size;
    if (size == null) {
        const response = await fetch(asset.uri);
        if (!response.ok) throw new Error('Unable to read the selected file. Select it again.');
        size = (await response.blob()).size;
    }
    if (!Number.isSafeInteger(size) || size <= 0 || size > MAX_BYTES)
        throw new Error('Choose a nonempty audio or video file no larger than 25 MB.');
    if (Platform.OS === 'web' && !webFile)
        throw new Error('Unable to read the selected browser file. Select it again.');
    const media: TaskMediaAttachment = { id: uuid(), name: asset.name, uri: asset.uri, mimeType, sizeBytes: size, kind: type.kind };
    if (webFile) { await bookingFile(media.id, webFile); webFiles.set(media.id, webFile); }
    if (Platform.OS !== 'web') {
        const target = new NativeFile(Paths.document, `booking-${media.id}.${type.extension}`);
        new NativeFile(media.uri).copy(target);
        media.uri = target.uri;
    }
    return media;
}

export async function uploadTaskMedia(draft: Draft, taskId: string) {
    for (const media of draftMedia(draft)) await uploadOneTaskMedia(draft, taskId, media);
}

async function uploadOneTaskMedia(draft: Draft, taskId: string, media: TaskMediaAttachment) {
    if (media.recorded) return;
    if (draft.taskId !== taskId || await userId() !== draft.owner)
        throw new Error('This attachment does not belong to the submitted task.');
    const type = TYPES[media.mimeType];
    if (!type || type.kind !== media.kind || !Number.isSafeInteger(media.sizeBytes) || media.sizeBytes <= 0 || media.sizeBytes > MAX_BYTES)
        throw new Error('This attachment is invalid. Clear it and select a supported file.');
    const path = mediaPath(draft, taskId, media, type.extension);
    const client = requireSupabase();
    // A previous attempt may have inserted the row but failed to save the local draft.
    const existing = await client.from('task_media').select('id').eq('id', media.id).eq('task_id', taskId).eq('uploaded_by', draft.owner).maybeSingle();
    if (existing.error) throw new Error(`Unable to check attachment status: ${existing.error.message}`);
    if (existing.data) {
        media.recorded = true;
        await saveDraft(draft);
        forgetMediaFile(media);
        return;
    }
    if (!media.uploaded) {
        if (!mediaFileAvailable(media)) throw new Error('The selected file is no longer available. Select it again to upload.');
        const file = Platform.OS === 'web' ? webFiles.get(media.id)! : null;
        const response = file || Platform.OS !== 'web' ? null : await fetch(media.uri);
        if (response && !response.ok) throw new Error('Unable to read the selected file. Select it again.');
        const bytes = file ? await file.arrayBuffer() : Platform.OS !== 'web' ? await new NativeFile(media.uri).arrayBuffer() : await response!.arrayBuffer();
        if (bytes.byteLength !== media.sizeBytes || bytes.byteLength > MAX_BYTES)
            throw new Error('The selected file changed or exceeds 25 MB. Select it again.');
        const uploaded = await client.storage.from(BUCKET).upload(path, bytes, { contentType: media.mimeType, upsert: false });
        // The object may exist when a prior upload succeeded but saving the
        // local "uploaded" marker failed. This path is unique to this media ID.
        if (uploaded.error && uploaded.error.statusCode !== '409' && uploaded.error.statusCode !== 'ResourceAlreadyExists')
            throw new Error(`Attachment upload failed: ${uploaded.error.message}`);
        media.uploaded = true;
        await saveDraft(draft);
    }
    const inserted = await client.from('task_media').insert({ id: media.id, task_id: taskId, uploaded_by: draft.owner, kind: media.kind, storage_path: path, mime_type: media.mimeType, size_bytes: media.sizeBytes });
    if (inserted.error) throw new Error(`Attachment metadata could not be saved: ${inserted.error.message}`);
    media.recorded = true;
    await saveDraft(draft);
    forgetMediaFile(media);
}

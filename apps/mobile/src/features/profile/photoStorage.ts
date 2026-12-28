import * as ImagePicker from 'expo-image-picker';
import { File } from 'expo-file-system';
import { Platform } from 'react-native';
import { requireSupabase } from '../../lib/supabase';
import { attachmentFormat, messageId, validateImageBytes } from '../chat/attachments';

export function avatarUrl(path?: string | null) {
  if (!path || !/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp)$/.test(path)) return undefined;
  return requireSupabase().storage.from('avatars').getPublicUrl(path).data.publicUrl;
}
export async function uploadProfilePhoto(owner: string) {
  if (Platform.OS !== 'web' && !(await ImagePicker.requestMediaLibraryPermissionsAsync()).granted) throw new Error('Allow photo-library access to choose a profile picture.');
  const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.85 });
  if (picked.canceled || !picked.assets[0]) return null;
  const asset = picked.assets[0], db = requireSupabase(), auth = await db.auth.getUser();
  if (asset.fileSize && asset.fileSize > 5 * 1024 * 1024) throw new Error('Choose a profile photo up to 5 MB.');
  if (auth.error || auth.data.user?.id !== owner) throw new Error('Your account changed. Reopen your profile.');
  const bytes = Platform.OS === 'web' ? await fetch(asset.uri).then(response => response.arrayBuffer()) : await new File(asset.uri).arrayBuffer();
  if (bytes.byteLength > 5 * 1024 * 1024) throw new Error('Choose a profile photo up to 5 MB.');
  const format = attachmentFormat(asset.mimeType || asset.file?.type || '', bytes.byteLength);
  if (format.kind !== 'image') throw new Error('Choose a JPG, PNG or WebP photo.');
  validateImageBytes(new Uint8Array(bytes), format.mime);
  const path = `${owner}/${messageId()}.${format.extension}`, bucket = db.storage.from('avatars');
  const old = await db.from('profiles').select('avatar_path').eq('id', owner).single();
  if (old.error) throw new Error('Your profile could not load. Please retry.');
  const uploaded = await bucket.upload(path, bytes, { contentType: format.mime, upsert: false });
  if (uploaded.error) throw new Error('Photo upload failed. Please retry.');
  const saved = await db.from('profiles').update({ avatar_path: path }).eq('id', owner).select('id').single();
  if (saved.error) { await bucket.remove([path]); throw new Error('Your profile could not save. Please retry.'); }
  if (old.data.avatar_path?.startsWith(`${owner}/`)) await bucket.remove([old.data.avatar_path]);
  return path;
}

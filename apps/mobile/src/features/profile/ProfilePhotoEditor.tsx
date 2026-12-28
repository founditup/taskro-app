import { useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { Avatar } from './Avatar';
import { uploadProfilePhoto } from './photoStorage';
export function ProfilePhotoEditor({ owner, name, path, onSaved }: { owner: string; name: string; path?: string | null | undefined; onSaved?: ((path: string) => void | Promise<void>) | undefined }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [saved, setSaved] = useState<string | null>(null);
  return <ProfilePhotoView name={name} path={saved||path} busy={busy} error={error} onPick={()=>{setBusy(true);setError('');void uploadProfilePhoto(owner).then(async next=>{if(next){setSaved(next);await onSaved?.(next);}}).catch(cause=>setError(cause instanceof Error?cause.message:'Could not save your photo.')).finally(()=>setBusy(false));}}/>;
}
export function ProfilePhotoView({name,path,busy=false,error='',onPick}:{name:string;path?:string|null|undefined;busy?:boolean;error?:string;onPick:()=>void}) {
  return <View style={{ alignItems: 'center', paddingVertical: 12, gap: 10 }}><Avatar name={name} path={path} size={80}/><Pressable accessibilityRole="button" accessibilityLabel="Upload profile photo" disabled={busy} style={{ minHeight: 44, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: '#e7f2e9', borderRadius: 14 }} onPress={onPick}>{busy ? <ActivityIndicator color="#176c40"/> : <Text style={{ color: '#176c40', fontWeight: '600' }}>{path ? 'Change photo' : 'Add profile photo'}</Text>}</Pressable><Text style={{ color: '#738078', fontSize: 11 }}>Shown on your Taskro profile and chats · up to 5 MB</Text>{error ? <Text accessibilityRole="alert" style={{ color: '#b83b3b', fontSize: 12 }}>{error}</Text> : null}</View>;
}

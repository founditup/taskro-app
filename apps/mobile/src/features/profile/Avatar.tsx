import { useState } from 'react';
import { Image, Text, View } from 'react-native';
import { avatarUrl } from './photoStorage';
export function Avatar({ name, path, size = 44 }: { name: string; path?: string | null | undefined; size?: number }) {
  const url = avatarUrl(path), [failed, setFailed] = useState<string | undefined>(undefined);
  const initials = name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();
  return url && failed !== url ? <Image accessibilityLabel={`${name}'s profile photo`} source={{ uri: url }} onError={() => setFailed(url)} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: '#e7f2e9' }}/> : <View accessibilityLabel={`${name}'s profile`} style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: '#e7f2e9' }}><Text style={{ color: '#176c40', fontSize: size * .32, fontWeight: '700' }}>{initials || '?'}</Text></View>;
}

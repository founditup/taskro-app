import { useState } from 'react';
import { Alert, Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { colors, font, radius } from '../features/customer/theme';

type Props = {
  title: string;
  subtitle: string;
  max?: number;
  compact?: boolean;
  onChange?: (uris: string[]) => void;
};

export function PhotoPicker({ title, subtitle, max = 5, compact = false, onChange }: Props) {
  const [photos, setPhotos] = useState<string[]>([]);

  const update = (next: string[]) => {
    setPhotos(next);
    onChange?.(next);
  };

  const pick = async () => {
    if (photos.length >= max) return;
    if (Platform.OS !== 'web') {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Photo access needed', 'Allow photo access to add images to Taskro.');
        return;
      }
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: max - photos.length,
      quality: 0.82,
    });
    if (!result.canceled) update([...photos, ...result.assets.map(asset => asset.uri)].slice(0, max));
  };

  return <View style={styles.wrap}>
    {photos.length > 0 ? <View style={styles.previews}>{photos.map((uri, index) => <View key={`${uri}-${index}`} style={[styles.previewWrap, compact && styles.previewWrapCompact]}>
      <Image source={{ uri }} style={styles.preview} resizeMode="cover" />
      <Pressable accessibilityLabel={`Remove image ${index + 1}`} onPress={() => update(photos.filter((_, i) => i !== index))} style={styles.remove}>
        <Ionicons name="close" size={14} color="#fff" />
      </Pressable>
    </View>)}</View> : null}
    <Pressable accessibilityRole="button" onPress={pick} style={[styles.picker, compact && styles.pickerCompact]}>
      <View style={styles.icon}><Ionicons name="images-outline" size={22} color={colors.green} /></View>
      <View style={styles.copy}><Text style={styles.title}>{photos.length ? `Add more images · ${photos.length}/${max}` : title}</Text><Text style={styles.subtitle}>{subtitle}</Text></View>
      <Ionicons name="add" size={20} color={colors.ink} />
    </Pressable>
  </View>;
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  previews: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  previewWrap: { width: '31%', aspectRatio: 1, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.line },
  previewWrapCompact: { width: 76, height: 76 },
  preview: { width: '100%', height: '100%' },
  remove: { position: 'absolute', right: 5, top: 5, width: 24, height: 24, borderRadius: 12, backgroundColor: 'rgba(9,9,11,.82)', alignItems: 'center', justifyContent: 'center' },
  picker: { minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: radius.md, borderWidth: 1, borderStyle: 'dashed', borderColor: '#98A2B3', backgroundColor: colors.surface, padding: 13 },
  pickerCompact: { minHeight: 62 },
  icon: { width: 42, height: 42, borderRadius: 12, backgroundColor: colors.mint, alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1 },
  title: { fontFamily: font, color: colors.ink, fontSize: 14, fontWeight: '700' },
  subtitle: { fontFamily: font, color: colors.muted, fontSize: 11, lineHeight: 16, marginTop: 3 },
});

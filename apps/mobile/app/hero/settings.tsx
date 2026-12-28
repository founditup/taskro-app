import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, font, radius } from '../../src/features/customer/theme';
import { publicAccountEmail } from '../../src/lib/email';
import { authError, useAuth } from '../../src/lib/auth';

const links = [
  { label: 'Google & phone sign-in', icon: 'key-outline', href: '/hero/identity' },
  { label: 'Your profile', icon: 'person-outline', href: '/hero/profile' },
  { label: 'Personal & work details', icon: 'create-outline', href: '/onboarding/complete-profile' },
  { label: 'Business profile', icon: 'briefcase-outline', href: '/hero/business' },
  { label: 'Availability', icon: 'toggle-outline', href: '/hero/availability' },
  { label: 'Work location', icon: 'location-outline', href: '/hero/work-location' },
  { label: 'Identity & KYC (optional)', icon: 'shield-checkmark-outline', href: '/hero/kyc' },
  { label: 'Earnings', icon: 'cash-outline', href: '/hero/earnings' },
  { label: 'Wallet', icon: 'wallet-outline', href: '/hero/wallet' },
  { label: 'Help & support', icon: 'help-circle-outline', href: '/hero/support' },
  { label: 'Terms & privacy', icon: 'document-text-outline', href: '/hero/legal' },
] as const;

export default function HeroSettings() {
  const { profile, session, signOut } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function logout() {
    if (busy) return;
    setBusy(true);
    setError('');
    try { await signOut(); }
    catch (cause) { setError(authError(cause)); }
    finally { setBusy(false); }
  }

  return <HeroSettingsView name={profile?.full_name||'TaskHero'} email={publicAccountEmail(session?.user.email)||profile?.phone||'Phone sign-in'} busy={busy} error={error} onLogout={()=>void logout()} onNavigate={href=>router.push(href as Parameters<typeof router.push>[0])}/>;
}
export function HeroSettingsView({name,email,busy=false,error='',onNavigate,onLogout}:{name:string;email:string;busy?:boolean;error?:string;onNavigate:(href:string)=>void;onLogout:()=>void}) {
  return <SafeAreaView style={styles.safe}><ScrollView contentContainerStyle={styles.content}>
    <View><Text style={styles.eyebrow}>ACCOUNT</Text><Text style={styles.title}>Your TaskHero account</Text></View>
    <View style={styles.card}>
      <Text style={styles.name}>{name}</Text>
      <Text style={styles.detail}>{email}</Text>
    </View>
    <View style={styles.card}>{links.map((link, index) => <Pressable
      key={link.href}
      accessibilityRole="button"
      onPress={() => onNavigate(link.href)}
      style={[styles.link, index > 0 && styles.border]}
    >
      <Ionicons name={link.icon} size={21} color={colors.green} />
      <Text style={styles.linkText}>{link.label}</Text>
      <Ionicons name="chevron-forward" size={17} color={colors.muted} />
    </Pressable>)}</View>
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: busy }} disabled={busy} onPress={onLogout} style={styles.signOut}>
      <Ionicons name="log-out-outline" size={19} color={colors.danger} />
      <Text style={styles.signOutText}>{busy ? 'Signing out…' : 'Sign out'}</Text>
    </Pressable>
  </ScrollView></SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: 20, gap: 16, paddingBottom: 32 },
  eyebrow: { fontFamily: font, color: colors.green, fontSize: 11, fontWeight: '700', letterSpacing: 1.5 },
  title: { fontFamily: font, color: colors.ink, fontSize: 27, fontWeight: '700', marginTop: 7 },
  card: { backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 16, paddingVertical: 8 },
  name: { fontFamily: font, color: colors.ink, fontSize: 18, fontWeight: '700', marginTop: 10 },
  detail: { fontFamily: font, color: colors.muted, fontSize: 12, marginTop: 4, marginBottom: 10 },
  link: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 12 },
  border: { borderTopWidth: 1, borderTopColor: colors.line },
  linkText: { flex: 1, fontFamily: font, color: colors.ink, fontSize: 14, fontWeight: '600' },
  signOut: { minHeight: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#FEF3F2', borderRadius: radius.md, borderWidth: 1, borderColor: '#F8C7C1' },
  signOutText: { fontFamily: font, color: colors.danger, fontSize: 14, fontWeight: '700' },
  error: { fontFamily: font, color: colors.danger, fontSize: 13 },
});

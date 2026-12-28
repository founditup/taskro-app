import { useEffect, useRef, useState } from 'react';
import { Redirect, router } from 'expo-router';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Body, Button, Card, Field, Header, Screen } from '../../src/features/customer/ui';
import { colors, font } from '../../src/features/customer/theme';
import { authError, profileAccessError, useAuth, type Profile } from '../../src/lib/auth';
import { appEntry, appHome, appRole } from '../../src/lib/appAudience';
import { requireSupabase } from '../../src/lib/supabase';
import { needsProfileCompletion, personalDetails, workDetails } from '../../src/lib/profileCompletion';
import { updateHeroProfile } from '../../src/features/hero/live';

export default function CompleteProfile() {
  const { profile } = useAuth();
  if (!profile || profileAccessError(profile)) return <Redirect href={appEntry} />;
  return <ProfileEditor key={profile.id} profile={profile} />;
}

function ProfileEditor({ profile }: { profile: Profile }) {
  const { refresh, signOut } = useAuth();
  const [name, setName] = useState(profile?.full_name ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [bio, setBio] = useState(profile?.work_bio ?? '');
  const [radius, setRadius] = useState('');
  const [loading, setLoading] = useState(profile?.role === 'hero');
  const [loadError, setLoadError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);
  const hero = profile?.role === 'hero';
  const owner = profile?.id;
  const required = profile ? needsProfileCompletion(profile) : true;
  useEffect(() => {
    if (!hero || !owner) return;
    let alive = true;
    void requireSupabase().from('hero_profiles').select('bio,service_radius_m').eq('user_id', owner).single().then(result => {
      if (!alive) return;
      if (result.error || !result.data) setLoadError('Unable to load work preferences. Please retry.');
      else { setBio(result.data.bio ?? ''); setRadius(String(result.data.service_radius_m / 1000)); setLoadError(''); }
      setLoading(false);
    });
    return () => { alive = false; };
  }, [hero, owner, attempt]);
  async function run(action: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true; setBusy(true); setError('');
    try { await action(); } catch (cause) { setError(authError(cause)); }
    finally { pending.current = false; setBusy(false); }
  }
  async function save(kyc = false) {
    if (!profile) throw new Error('Sign in again to complete your profile.');
    const details = personalDetails(name, phone);
    const work = hero ? workDetails(bio, radius) : null;
    const client = requireSupabase();
    const identity = await client.auth.getUser();
    if (identity.error || identity.data.user?.id !== profile.id) throw new Error('Your session changed. Sign in again.');
    // Update only the existing, column-granted personal fields. Never change roles or auth metadata.
    const result = await client.from('profiles').update(details).eq('id', profile.id).is('deleted_at', null).select('id').single();
    if (result.error || !result.data) throw new Error(result.error?.code === '23505' ? 'This mobile number is already linked to another account.' : result.error?.message || 'Unable to save your personal details.');
    if (work) await updateHeroProfile(work);
    await refresh();
    router.replace(kyc && hero ? '/hero/kyc' : appHome);
  }
  return <Screen><Header title={required ? 'Complete your profile' : hero ? 'Personal & work details' : 'Personal details'} back={!required} />
    <View style={styles.intro}><Text style={styles.title}>{hero ? 'Ready to lend a hand?' : 'Make it yours.'}</Text><Body>Add your name and mobile number so we can support your account and tasks. Your sign-in method stays connected to this profile.</Body></View>
    {loading ? <ActivityIndicator accessibilityLabel="Loading work details" /> : loadError ? <><Text accessibilityRole="alert" style={styles.error}>{loadError}</Text><Button label="Retry" onPress={() => { setLoading(true); setAttempt(value => value + 1); }} /></> : <>
      <Card><Text style={styles.section}>Your contact details</Text><Field label="Full name" value={name} onChangeText={setName} maxLength={120} autoComplete="name" editable={!busy} /><Field label="Mobile number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" maxLength={25} editable={!busy} /></Card>
      {hero && <Card><Text style={styles.section}>Your work preferences</Text><Field label="Your skills & work experience" value={bio} onChangeText={setBio} multiline maxLength={500} editable={!busy} /><Field label="Work radius (km)" value={radius} onChangeText={setRadius} keyboardType="decimal-pad" editable={!busy} hint="Between 0.5 and 100 km. You can change this in Availability." /><Body>KYC is optional. You can receive work without submitting identity documents. Verify later from Account whenever you choose.</Body></Card>}
      <Button label={busy ? 'Saving…' : hero ? 'Save & continue without KYC' : 'Save & continue'} disabled={busy} onPress={() => void run(() => save())} />
      {hero && <Button label="Save & verify identity (optional)" variant="ghost" disabled={busy} onPress={() => void run(() => save(true))} />}
      {!required && profile && <Button label="Back to account" variant="ghost" disabled={busy} onPress={() => router.replace(appRole === 'hero' ? '/hero/settings' : '/(customer)/profile')} />}
    </>}
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    <Button label={busy ? 'Please wait…' : 'Sign out'} variant="ghost" disabled={busy} onPress={() => void run(signOut)} />
  </Screen>;
}

const styles = StyleSheet.create({
  intro: { gap: 16, marginBottom: 8 },
  title: { fontFamily: font, fontSize: 38, lineHeight: 46, letterSpacing: -1, fontWeight: '800', color: colors.ink },
  section: { fontFamily: font, fontSize: 21, fontWeight: '800', color: colors.ink, marginBottom: 6 },
  error: { fontFamily: font, fontSize: 14, lineHeight: 21, color: colors.danger },
});

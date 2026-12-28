import { useEffect, useId, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { ConfirmationResult } from 'firebase/auth';
import { Button, Field } from '../customer/ui';
import { colors, font } from '../customer/theme';
import { appRole } from '../../lib/appAudience';
import { normalizeIndianPhone } from '../../lib/phone';
import { requireSupabase } from '../../lib/supabase';
import { beginPhoneSignIn, confirmPhoneSignIn, isFirebaseSocialEnabled, resumeGoogleRedirect, signInGoogle } from './social';

function providerError(error: unknown): string {
  const code = (error as { code?: string })?.code;
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return 'Google sign-in was cancelled.';
  if (code === 'auth/invalid-verification-code') return 'That code is incorrect. Check the SMS and try again.';
  if (code === 'auth/code-expired' || code === 'auth/session-expired') return 'That code expired. Request a new one.';
  if (code === 'auth/too-many-requests' || code === 'auth/quota-exceeded') return 'Phone sign-in is temporarily limited. Try later or use email and password.';
  if (code === 'auth/unauthorized-domain' || code === 'auth/operation-not-allowed' || code === 'auth/billing-not-enabled') return 'This sign-in method is not available on this domain yet. Use email and password.';
  return error instanceof Error ? error.message : 'Sign-in could not finish. Please retry.';
}
export function FirebaseSignInOptions({ disabled = false, linkExisting = false, onAuthenticated }: { disabled?: boolean; linkExisting?: boolean; onAuthenticated?: () => Promise<void> }) {
  const enabled = isFirebaseSocialEnabled();
  const [phoneMode, setPhoneMode] = useState(false);
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [needsName, setNeedsName] = useState(false);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const pending = useRef(false);
  const alive = useRef(true);
  const challenge = useRef<{ confirmation: ConfirmationResult; clear: () => void } | null>(null);
  const containerId = `firebase-recaptcha-${useId()}`;
  const callback = useRef(onAuthenticated);
  useEffect(() => { callback.current = onAuthenticated; }, [onAuthenticated]);
  useEffect(() => {
    alive.current = true;
    if (enabled) void resumeGoogleRedirect(appRole, requireSupabase(), { linkExisting }).then(async session => {
      if (session && alive.current) await callback.current?.();
    }).catch(error => { if (alive.current) { const text = providerError(error); setMessage(text); if (/full name/i.test(text)) setNeedsName(true); } });
    return () => { alive.current = false; challenge.current?.clear(); };
  }, [enabled, linkExisting]);
  useEffect(() => {
    if (!cooldown) return;
    const timer = setTimeout(() => setCooldown(value => Math.max(0, value - 1)), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);
  if (!enabled) return null;
  async function run(action: () => Promise<void>) {
    if (pending.current || disabled) return;
    pending.current = true; setBusy(true); setMessage('');
    try { await action(); }
    catch (error) { if (alive.current) { const text = providerError(error); setMessage(text); if (/full name/i.test(text)) setNeedsName(true); } }
    finally { pending.current = false; if (alive.current) setBusy(false); }
  }
  async function sendCode() {
    const normalized = normalizeIndianPhone(phone);
    const container = document.getElementById(containerId);
    if (!container) throw new Error('Phone verification could not start. Refresh and try again.');
    challenge.current?.clear(); challenge.current = null;
    const next = await beginPhoneSignIn(normalized, container);
    if (!alive.current) { next.clear(); return; }
    challenge.current = next; setSent(true); setCooldown(60); setCode('');
  }
  return <View style={styles.container}>
    <View style={styles.divider}><View style={styles.line}/><Text style={styles.muted}>{linkExisting ? 'Link another sign-in method' : 'or continue with'}</Text><View style={styles.line}/></View>
    {needsName && !phoneMode ? <Field label="Full name" value={name} onChangeText={setName} placeholder="Your name" autoComplete="name" maxLength={120} editable={!busy && !disabled}/> : null}
    <Button label={busy && !phoneMode ? 'Connecting…' : linkExisting ? 'Link Google account' : 'Continue with Google'} variant="secondary" disabled={disabled || busy} onPress={() => void run(async () => {
      const session = await signInGoogle(appRole, requireSupabase(), name, { linkExisting });
      if (session) await callback.current?.();
    })}/>
    <Pressable accessibilityRole="button" disabled={disabled || busy} onPress={() => setPhoneMode(value => !value)} style={styles.phoneButton}>
      <Ionicons name="phone-portrait-outline" size={20} color={colors.ink}/><Text style={styles.phoneText}>{phoneMode ? 'Hide phone sign-in' : linkExisting ? 'Link verified mobile number' : 'Continue with mobile number'}</Text>
    </Pressable>
    {phoneMode ? <View style={styles.form}>
      <Field label="Full name" value={name} onChangeText={setName} placeholder="Your name" autoComplete="name" maxLength={120} editable={!busy && !disabled}/>
      <Field label="Mobile number" value={phone} onChangeText={value => { setPhone(value); setSent(false); challenge.current?.clear(); challenge.current = null; }} placeholder="10-digit Indian mobile number" keyboardType="phone-pad" autoComplete="tel" maxLength={25} editable={!busy && !disabled}/>
      {sent ? <><Field label="SMS verification code" value={code} onChangeText={setCode} placeholder="6-digit code" keyboardType="number-pad" autoComplete="sms-otp" maxLength={6} editable={!busy && !disabled}/>
        <Button label={busy ? 'Verifying…' : linkExisting ? 'Verify and link' : 'Verify and continue'} disabled={disabled || busy} onPress={() => void run(async () => {
          if (!challenge.current) throw new Error('Request a new code first.');
          await confirmPhoneSignIn(challenge.current.confirmation, code, appRole, requireSupabase(), name, { linkExisting });
          challenge.current.clear(); challenge.current = null;
          await callback.current?.();
        })}/></> : null}
      <Button label={cooldown ? `Resend in ${cooldown}s` : sent ? 'Resend code' : busy ? 'Sending code…' : 'Send verification code'} variant={sent ? 'ghost' : 'secondary'} disabled={disabled || busy || cooldown > 0} onPress={() => void run(sendCode)}/>
      <Text style={styles.muted}>A verification SMS will be sent to your number. Standard SMS charges may apply.</Text>
    </View> : null}
    <View nativeID={containerId}/>
    {message ? <Text accessibilityRole="alert" style={styles.error}>{message}</Text> : null}
  </View>;
}
const styles = StyleSheet.create({
  container: { gap: 12, marginVertical: 12 }, divider: { flexDirection: 'row', gap: 12, alignItems: 'center', marginBottom: 4 },
  line: { flex: 1, height: 1, backgroundColor: '#e7eae5' }, muted: { fontFamily: font, fontSize: 12, color: colors.muted, lineHeight: 18 },
  phoneButton: { minHeight: 46, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 9 },
  phoneText: { fontFamily: font, fontSize: 14, fontWeight: '600', color: colors.ink }, form: { gap: 12 },
  error: { fontFamily: font, color: colors.danger, fontSize: 13, lineHeight: 20 },
});

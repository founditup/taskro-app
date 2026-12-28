import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Button, Field, Header, Screen } from '../../src/features/customer/ui';
import { BrandLogo } from '../../src/components/BrandLogo';
import { appRole as role, appDemo } from '../../src/lib/appAudience';
import { colors, font } from '../../src/features/customer/theme';
import { authError, profileAccessError, requestPasswordReset, useAuth } from '../../src/lib/auth';
import { FirebaseSignInOptions } from '../../src/features/firebase/FirebaseSignInOptions';

export default function SignIn() {
  const params = useLocalSearchParams<{ mode?: string }>();
  const { authenticate, session, profile, error: accountError, recovery, completePasswordReset, cancelPasswordReset, refresh, signOut } = useAuth();
  const [signup, setSignup] = useState(params.mode === 'signup');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [view, setView] = useState<'auth' | 'forgot'>('auth');
  const [resetCompleted, setResetCompleted] = useState(false);
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetRequested, setResetRequested] = useState(false);
  const [lastRequest, setLastRequest] = useState(0);
  const [cooldown, setCooldown] = useState(0);
  const pending = useRef(false);
  useEffect(() => {
    if (!lastRequest) return;
    const timer = setInterval(() => setCooldown(Math.max(0, Math.ceil((lastRequest + 60_000 - Date.now()) / 1000))), 1000);
    return () => clearInterval(timer);
  }, [lastRequest]);
  const currentView = recovery.status !== 'idle' || (params.mode === 'reset' && !resetCompleted) ? 'reset' : view;
  async function run(action: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true; setBusy(true); setMessage('');
    try { await action(); } catch (error) { setMessage(authError(error)); }
    finally { pending.current = false; setBusy(false); }
  }
  return <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}><Screen>
    <Header title="" backRole={role} action={<BrandLogo style={styles.logo}/>} /><View style={styles.copy}><Text style={styles.eyebrow}>{role === 'hero' ? 'TASKHERO · YOUR WORKSPACE' : 'GET HELP · BOOK LOCAL HELP'}</Text><Text style={styles.title}>{currentView === 'forgot' ? 'Reset your password.' : currentView === 'reset' ? 'Choose a new password.' : signup ? 'Let’s get you started.' : 'Welcome back.'}</Text><Text style={styles.body}>{currentView === 'forgot' ? 'Enter your account email and we’ll send a reset link if an account exists.' : currentView === 'reset' ? 'Open the link from your reset email, then choose a new password.' : signup ? 'Add your contact details and use email and password to sign in. No OTP needed.' : 'Sign in with your email and password.'}</Text></View>
    {currentView === 'forgot' ? <>
      <Field label="Email address" placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" textContentType="emailAddress" value={email} onChangeText={setEmail} maxLength={254} editable={!busy} />
      {message ? <Text accessibilityRole="alert" style={styles.message}>{message}</Text> : null}
      {resetRequested ? <Text accessibilityRole="alert" style={styles.notice}>If an account exists for this address, a reset link will arrive shortly. Check spam too. You can request another link after a minute.</Text> : null}
      <Button label={busy ? 'Requesting…' : cooldown ? `Try again in ${cooldown}s` : 'Send reset link'} disabled={busy || cooldown > 0} onPress={() => void run(async () => { await requestPasswordReset(email); setLastRequest(Date.now()); setCooldown(60); setResetRequested(true); })} />
      <Pressable accessibilityRole="button" disabled={busy} onPress={() => { setView('auth'); setMessage(''); }} style={styles.switch}><Text style={styles.switchText}>Back to sign in</Text></Pressable>
    </> : currentView === 'reset' ? <>
      {recovery.status === 'loading' ? <Text accessibilityRole="alert" style={styles.notice}>Checking your reset link…</Text> : recovery.status === 'ready' ? <>
        <Field label="New password" placeholder="At least 8 characters" value={password} onChangeText={setPassword} secureTextEntry={!visible} autoCapitalize="none" autoCorrect={false} autoComplete="new-password" editable={!busy} />
        <Field label="Confirm new password" placeholder="Enter it again" value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry={!visible} autoCapitalize="none" autoCorrect={false} autoComplete="new-password" editable={!busy} />
        <Pressable accessibilityRole="button" onPress={() => setVisible(!visible)} disabled={busy} style={styles.show}><Ionicons name={visible ? "eye-off-outline" : "eye-outline"} size={20} color={colors.green}/><Text style={styles.showText}>{visible ? 'Hide passwords' : 'Show passwords'}</Text></Pressable>
        {message ? <Text accessibilityRole="alert" style={styles.message}>{message}</Text> : null}
        <Button label={busy ? 'Updating…' : 'Update password'} disabled={busy} onPress={() => void run(async () => {
          if (password !== confirmPassword) throw new Error('Passwords do not match.');
          const warning = await completePasswordReset(password);
          setPassword(''); setConfirmPassword(''); setResetCompleted(true); setView('auth'); setSignup(false);
          setMessage(warning || 'Password changed. Sign in with your new password.');
        })} />
      </> : <>
        <Text accessibilityRole="alert" style={styles.message}>{recovery.message || 'This reset link is invalid or expired. Request a new one.'}</Text>
        <Button label="Request a new link" disabled={busy} onPress={() => void run(async () => { await cancelPasswordReset(); setResetCompleted(true); setView('forgot'); })} />
      </>}
    </> : session ? <>
      <Text accessibilityRole="alert" style={styles.message}>{message || (profile && profileAccessError(profile)) || accountError || 'Your account is being loaded.'}</Text>
      <Button label={busy ? 'Please wait…' : 'Retry loading account'} disabled={busy} onPress={() => void run(refresh)} />
      <Button label="Sign out" variant="ghost" disabled={busy} onPress={() => void run(signOut)} />
    </> : <>
      {signup ? <>
        <Field label="Full name" placeholder="How should we call you?" value={name} onChangeText={setName} autoComplete="name" maxLength={120} editable={!busy} />
        <Field label="Mobile number" placeholder="10-digit Indian mobile number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" maxLength={25} editable={!busy} hint="For your profile and task contact. No OTP is required." />
      </> : null}
      <Field label="Email address" placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" textContentType="emailAddress" value={email} onChangeText={setEmail} maxLength={254} editable={!busy} />
      <Field label="Password" placeholder={signup ? 'Create a password (8+ characters)' : 'Enter your password'} value={password} onChangeText={setPassword} secureTextEntry={!visible} autoCapitalize="none" autoCorrect={false} autoComplete={signup ? 'new-password' : 'current-password'} editable={!busy} />
      <Pressable accessibilityRole="button" onPress={() => setVisible(!visible)} disabled={busy} style={styles.show}><Ionicons name={visible ? "eye-off-outline" : "eye-outline"} size={20} color={colors.green}/><Text style={styles.showText}>{visible ? 'Hide password' : 'Show password'}</Text></Pressable>
      {message || accountError ? <Text accessibilityRole="alert" style={styles.message}>{message || accountError}</Text> : null}
      <Button label={busy ? (signup ? 'Creating your account…' : 'Signing in…') : signup ? 'Create account' : 'Sign in'} disabled={busy} onPress={() => void run(() => authenticate({ signup, role, name, phone, email, password }))} />
      <FirebaseSignInOptions disabled={busy} onAuthenticated={refresh}/>
      <Pressable accessibilityRole="button" disabled={busy} onPress={() => { setSignup(!signup); setMessage(''); setPassword(''); }} style={styles.switch}><Text style={styles.switchText}>{signup ? 'Already have an account? ' : 'New to Taskro? '}<Text style={styles.switchAccent}>{signup ? 'Sign in' : 'Create an account'}</Text></Text></Pressable>
      {!signup ? <Pressable accessibilityRole="button" disabled={busy} onPress={() => { setView('forgot'); setMessage(''); }} style={styles.forgot}><Text style={styles.forgotText}>Forgot password?</Text></Pressable> : null}
    </>}
    <Button label={role === 'hero' ? 'Try TaskHero demo' : 'Try Get Help demo'} variant="secondary" onPress={() => router.push(appDemo)}/>
  </Screen></KeyboardAvoidingView>;
}
const styles = StyleSheet.create({
  logo: { width: 108, height: 42 }, copy: { gap: 16, marginTop: 12, marginBottom: 16 },
  eyebrow: { color: colors.green, fontFamily: font, fontSize: 10, fontWeight: '600', letterSpacing: 1.3 },
  title: { color: colors.ink, fontFamily: font, fontSize: 40, lineHeight: 47, fontWeight: '800', letterSpacing: -1.2 },
  body: { color: colors.muted, fontFamily: font, fontSize: 15, lineHeight: 24 },
  show: { alignSelf: 'flex-end', flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 4 }, showText: { color: colors.green, fontFamily: font, fontSize: 12, fontWeight: '700' },
  message: { color: colors.danger, fontFamily: font, fontSize: 13, lineHeight: 20 },
  notice: { color: colors.ink, fontFamily: font, fontSize: 13, lineHeight: 20 },
  switch: { padding: 8, alignItems: 'center' }, switchText: { color: colors.muted, fontFamily: font, fontSize: 13 }, switchAccent: { color: colors.green, fontWeight: '800' },
  forgot: { alignItems: 'center', justifyContent: 'center', minHeight: 44, padding: 8 }, forgotText: { color: colors.muted, fontFamily: font, fontSize: 12, fontWeight: '700' },
});

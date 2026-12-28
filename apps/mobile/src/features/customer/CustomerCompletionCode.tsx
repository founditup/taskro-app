import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { AppState, Text, View } from 'react-native';
import { CompletionCodeError, canVerifyCompletion, completionSecondsRemaining, getCompletionCodeStatus, issueCompletionCode, type IssuedCompletionCode } from '../../data/completion';
import { requireSupabase } from '../../lib/supabase';
import { Body, Button, Card } from './ui';
import { colors, font } from './theme';
import { useLive } from './live';

/** A code is held only in this mounted customer's screen, never in a task row or persistent storage. */
export function CustomerCompletionCode({ taskId, taskStatus }: { taskId: string; taskStatus: string }) {
  return <CompletionContent key={`${taskId}:${taskStatus}`} taskId={taskId} taskStatus={taskStatus} />;
}
function CompletionContent({ taskId, taskStatus }: { taskId: string; taskStatus: string }) {
  const eligible = canVerifyCompletion(taskStatus);
  const [issued, setIssued] = useState<IssuedCompletionCode | null>(null);
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(false);
  const [retryAt, setRetryAt] = useState<string | null>(null);
  const [error, setError] = useState('');
  const generation = useRef(0);
  const lock = useRef(false);
  const status = useLive(useCallback(async () => eligible ? getCompletionCodeStatus(taskId) : null, [taskId, eligible]));
  useFocusEffect(useCallback(() => {
    const clear = () => { generation.current++; setIssued(null); };
    const app = AppState.addEventListener('change', state => { if (state !== 'active') clear(); });
    const auth = requireSupabase().auth.onAuthStateChange((event) => { if (['SIGNED_OUT', 'SIGNED_IN', 'USER_UPDATED', 'PASSWORD_RECOVERY'].includes(event)) clear(); });
    return () => { clear(); app.remove(); auth.data.subscription.unsubscribe(); };
  }, []));
  useEffect(() => {
    if (!issued && !retryAt) return;
    const tick = () => { setNow(Date.now()); if (issued && !completionSecondsRemaining(issued.expires_at)) setIssued(null); };
    tick(); const timer = setInterval(tick, 1000); return () => clearInterval(timer);
  }, [issued, retryAt]);
  const seconds = issued ? completionSecondsRemaining(issued.expires_at, now) : 0;
  const retrySeconds = completionSecondsRemaining(retryAt, now);
  const verified = status.data?.status === 'verified';
  const locked = status.data?.status === 'locked';
  const statusError = status.error;
  async function generate() {
    if (lock.current || !eligible || verified || locked || retrySeconds > 0) return;
    lock.current = true; setBusy(true); setError('');
    const request = generation.current;
    try {
      const next = await issueCompletionCode(taskId);
      if (generation.current === request) { setNow(Date.now()); setIssued(next); setRetryAt(new Date(Date.now() + next.retry_after_seconds * 1000).toISOString()); }
    } catch (failure) {
      if (generation.current === request) { setError(failure instanceof Error ? failure.message : 'Unable to issue a completion code.'); if (failure instanceof CompletionCodeError) setRetryAt(failure.retryAt); }
    } finally { lock.current = false; setBusy(false); }
  }
  if (!eligible) return null;
  return <Card><View style={{ gap: 14 }}>
    <Text style={{ fontFamily: font, fontWeight: '700', fontSize: 20, color: colors.ink }}>Confirm your task is complete</Text>
    <Body muted>Review the work and uploaded proof first. Share your completion code with your assigned TaskHero only when you are satisfied. Payment is handled separately.</Body>
    {verified ? <Body>Completion verified. Refresh your task to see its latest status.</Body> : <>
      {locked ? <Body>Code entry is locked. Contact task support for help.</Body> : null}
      {issued && seconds > 0 && !locked && !statusError ? <View style={{ padding: 18, borderRadius: 18, backgroundColor: '#F1F7DF', alignItems: 'center', gap: 8 }}>
        <Text style={{ fontFamily: font, fontWeight: '700', fontSize: 34, letterSpacing: 8, color: colors.ink }} accessibilityLabel={`Completion code ${issued.code.split('').join(' ')}`}>{issued.code}</Text>
        <Body muted>Expires in {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</Body>
      </View> : null}
      {status.loading ? <Body muted>Checking completion status…</Body> : null}
      {statusError || error ? <Text accessibilityRole="alert" style={{ color: colors.danger }}>{error || statusError}</Text> : null}
      {!statusError ? <Button label={busy ? 'Generating code…' : issued ? 'Generate a replacement code' : 'Get completion code'} disabled={busy || status.loading || locked || verified || retrySeconds > 0} onPress={() => void generate()} /> : <Button label="Retry completion status" variant="secondary" onPress={() => void status.refresh()} />}
      {retrySeconds > 0 ? <Body muted>You can request a replacement in {retrySeconds}s.</Body> : null}
      <Body muted>Codes expire automatically. A replacement invalidates the previous code. Do not share a code before the work is finished.</Body>
    </>}
  </View></Card>;
}

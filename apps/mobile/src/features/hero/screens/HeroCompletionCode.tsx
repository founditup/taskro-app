import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { AppState, Text, TextInput, View } from 'react-native';
import { canVerifyCompletion, completionSecondsRemaining, getCompletionCodeStatus, isCompletionCode, verifyCompletionCode } from '../../../data/completion';
import { Button, Card } from '../components/HeroUI';
import { ui, useLive } from '../components/LiveUI';

/** Assigned heroes can read code metadata, never the customer's plaintext code. */
export function HeroCompletionCode({ taskId, taskStatus, taskVersion, onVerified }: { taskId: string; taskStatus: string; taskVersion: number; onVerified: () => Promise<void> }) {
  return <CompletionContent key={`${taskId}:${taskStatus}`} taskId={taskId} taskStatus={taskStatus} taskVersion={taskVersion} onVerified={onVerified} />;
}
function CompletionContent({ taskId, taskStatus, taskVersion, onVerified }: { taskId: string; taskStatus: string; taskVersion: number; onVerified: () => Promise<void> }) {
  const eligible = canVerifyCompletion(taskStatus);
  const state = useLive(useCallback(async () => eligible ? getCompletionCodeStatus(taskId) : null, [taskId, eligible]), { pollMs: 15000 });
  const [code, setCode] = useState(''); const [busy, setBusy] = useState(false);
  const [error, setError] = useState(''); const [verified, setVerified] = useState(false);
  const [now, setNow] = useState(Date.now()); const lock = useRef(false);
  const generation = useRef(0);
  useFocusEffect(useCallback(() => {
    const clear = () => { generation.current++; setCode(''); };
    const app = AppState.addEventListener('change', value => { if (value !== 'active') clear(); });
    return () => { clear(); app.remove(); };
  }, []));
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer); }, []);
  const active = state.data?.status === 'active' && completionSecondsRemaining(state.data.expires_at, now) > 0;
  const locked = state.data?.status === 'locked';
  const complete = verified || state.data?.status === 'verified';
  async function confirm() {
    if (lock.current || !eligible || !active || !isCompletionCode(code) || complete) return;
    lock.current = true; setBusy(true); setError(''); const request = generation.current;
    const submitted = code; setCode('');
    try {
      const result = await verifyCompletionCode(taskId, submitted, taskVersion);
      if (generation.current !== request) return;
      if (!result.verified) { setError(result.error ?? 'The code was not accepted. Ask the customer to check or replace it.'); await state.reload(); return; }
      setVerified(true);
      try { await onVerified(); } catch { setError('Completion was verified, but task details could not refresh. Refresh the task.'); }
    } catch (failure) {
      if (generation.current === request) setError(failure instanceof Error ? failure.message : 'Could not verify completion. Refresh and try again.');
      await state.reload();
    } finally { lock.current = false; setBusy(false); }
  }
  if (!eligible) return null;
  return <Card><View style={ui.stack}>
    <Text style={ui.title}>Customer completion code</Text>
    <Text style={ui.copy}>{complete ? 'Completion verified by the server.' : 'Once the customer has checked your work, ask them for the 6-digit code in their task screen. Verification completes this task; it does not confirm payment.'}</Text>
    {!complete && <>
      {state.loading ? <Text style={ui.copy}>Checking completion status…</Text> : null}
      {locked ? <Text style={ui.copy}>Code entry is locked. Contact task support.</Text> : !active && !state.loading && !state.error ? <Text style={ui.copy}>Ask the customer to generate a new completion code. An expired code cannot be used.</Text> : null}
      {state.data?.attempts_remaining != null && !locked ? <Text style={ui.copy}>{state.data.attempts_remaining} attempts remaining</Text> : null}
      <TextInput accessibilityLabel="Customer’s 6-digit completion code" placeholder="6-digit completion code" placeholderTextColor="#73756D" style={ui.input} keyboardType="number-pad" inputMode="numeric" maxLength={6} autoCorrect={false} autoComplete="off" secureTextEntry editable={!busy && !!active && !locked} value={code} onChangeText={value => { setCode(value.replace(/\D/g, '').slice(0, 6)); setError(''); }} />
      <Button label={busy ? 'Verifying code…' : 'Verify and complete task'} disabled={busy || !active || locked || !!state.error || !isCompletionCode(code)} onPress={() => void confirm()} />
    </>}
    {error || state.error ? <Text accessibilityRole="alert" style={ui.error}>{error || state.error}</Text> : null}
    <Button label="Refresh completion status" variant="secondary" disabled={busy} onPress={() => void state.reload()} />
  </View></Card>;
}

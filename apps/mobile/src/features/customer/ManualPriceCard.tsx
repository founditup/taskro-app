import { useRef, useState } from 'react';
import { StyleSheet, Text, TextInput } from 'react-native';
import { requireSupabase } from '../../lib/supabase';
import { money, type Task } from './live';
import { Body, Button, Card } from './ui';
import { colors } from './theme';

type Action = 'accept' | 'reject' | 'question' | 'answer';
type Entry = {
  id: number;
  actor_id: string;
  kind: Action | 'offer';
  amount_paise: number | null;
  message: string | null;
};
export type ManualPriceFields = {
  customer_id: string;
  customer_budget_paise: number | null;
  pricing_status: string;
  expires_at: string | null;
  task_pricing_entries: Entry[];
};

export function ManualPriceCard({ task, expired, refresh }: { task: Task & ManualPriceFields; expired: boolean; refresh: () => Promise<void> }) {
  const [draft, setDraft] = useState<{ entryId: number; text: string }>();
  const [submitted, setSubmitted] = useState<number>();
  const [busy, setBusy] = useState<Action | null>(null);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const entries = task.task_pricing_entries;
  const latest = entries[0];
  const message = draft && draft.entryId === latest?.id ? draft.text : '';
  const open = task.status === 'draft' && !expired;
  const offer = open && task.pricing_status === 'offered' && latest?.kind === 'offer';
  const question = open && task.pricing_status === 'question' && latest?.kind === 'question';

  async function respond(action: Action) {
    if (lock.current || !latest || submitted === latest.id) return;
    lock.current = true;
    setBusy(action);
    setError('');
    try {
      const { error: failure } = await requireSupabase().rpc('respond_task_price', {
        p_task_id: task.id, p_entry_id: latest.id, p_action: action,
        p_message: action === 'answer' || action === 'question' ? message.trim() : null,
      });
      if (failure) throw new Error(failure.code === '22023'
        ? 'This price or question has changed. Check the latest update before responding.'
        : failure.message);
      setSubmitted(latest.id);
      setDraft(undefined);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not send your response.');
    } finally {
      await refresh();
      setBusy(null);
      lock.current = false;
    }
  }
  return <Card>
    <Text style={styles.title}>Admin pricing</Text>
    {task.pricing_status === 'accepted' && task.customer_budget_paise != null
      ? <Body>Accepted price · {money(task.customer_budget_paise)}</Body>
      : <Body muted>Your budget · {task.customer_budget_paise == null ? 'No budget entered' : money(task.customer_budget_paise)}</Body>}
    {offer && latest.amount_paise != null && <Text style={styles.amount}>Admin offer · {money(latest.amount_paise)}</Text>}
    {question && <Body>Admin has a question</Body>}
    {(offer || question) && !!latest.message && <Body>{latest.message}</Body>}
    {offer && <Body muted>{task.payment_method === 'cash'
      ? 'Accept to request a TaskHero. Pay cash after the task.'
      : 'Accept to continue to payment. Dispatch follows payment verification.'}</Body>}
    {open && task.pricing_status === 'rejected' && <Body>You rejected the price. A revised offer will appear here if admin sends one.</Body>}
    {expired && task.status === 'draft' && <Body muted>This pricing request has expired.</Body>}
    {open && task.pricing_status === 'pending' && <Body muted>Waiting for admin review.</Body>}
    {offer && <>
      <Button label="Accept price" disabled={submitted === latest?.id || !!busy} onPress={() => void respond('accept')} />
      <Button label="Reject price" variant="secondary" disabled={submitted === latest?.id || !!busy} onPress={() => void respond('reject')} />
    </>}
    {(offer || question) && <>
      <TextInput multiline maxLength={2000} placeholder={question ? 'Your answer' : 'Ask about this price'}
        accessibilityLabel={question ? 'Your answer' : 'Question about this price'} editable={!busy}
        value={message} onChangeText={text => setDraft({ entryId: latest.id, text })} style={styles.input} />
      <Button label={question ? 'Send answer' : 'Send question'} variant="secondary" disabled={submitted === latest?.id || !!busy || !message.trim()}
        onPress={() => void respond(question ? 'answer' : 'question')} />
    </>}
    {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    {entries.slice(offer || question ? 1 : 0).map(entry => <Body key={entry.id}>
      {entry.actor_id === task.customer_id ? 'You' : 'Admin'} · {entry.kind === 'offer' && entry.amount_paise !== null
        ? money(entry.amount_paise) : { accept: 'Price accepted', reject: 'Price rejected', question: 'Question', answer: 'Answer', offer: 'Offer' }[entry.kind]}
      {entry.message ? '\n' + entry.message : ''}
    </Body>)}
  </Card>;
}
const styles = StyleSheet.create({
  amount: { fontSize: 23, fontWeight: '700', color: colors.ink },
  title: { fontSize: 18, fontWeight: '700', color: colors.ink },
  input: { borderWidth: 1, borderColor: colors.line, borderRadius: 12, padding: 12, minHeight: 60, color: colors.ink },
  error: { color: colors.danger },
});

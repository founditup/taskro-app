import { useSafeBack } from '../../src/lib/useSafeBack';
import { useCallback, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Text, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { Button, Card, Header, InfoRow, Screen } from '../../src/features/hero/components/HeroUI';
import { ActionError, Field, LoadState, Notice, ui, useAction, useLive } from '../../src/features/hero/components/LiveUI';
import { account, checked, identity } from '../../src/features/hero/live';
import { MediaPlayer, quoteMedia, taskMedia, uploadQuoteAudio, validateQuoteAudio } from '../../src/features/hero/quoteMedia';
import { requireSupabase } from '../../src/lib/supabase';

type QuoteTask = { id: string; title: string; description: string; task_number: string; booking_mode: string; status: string; assigned_hero_id: string | null; customer_budget_paise: number | null; estimated_duration_minutes: number | null; expires_at: string | null };
type Quote = { id: string; amount_paise: number; eta_minutes: number | null; duration_minutes: number | null; message: string | null; status: string; expires_at: string };
const isUnexpired = (expiresAt: string) => Date.parse(expiresAt) > Date.now();

export default function HeroQuote() {
  const goBack = useSafeBack();
  const params = useLocalSearchParams<{ taskId?: string | string[] }>();
  const taskId = Array.isArray(params.taskId) ? params.taskId[0] : params.taskId;
  const [amount, setAmount] = useState('');
  const [eta, setEta] = useState('');
  const [duration, setDuration] = useState('');
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [audio, setAudio] = useState<DocumentPicker.DocumentPickerAsset | null>(null);
  const [pendingAudio, setPendingAudio] = useState<{ asset: DocumentPicker.DocumentPickerAsset; quoteId: string; mediaId: string; userId: string } | null>(null);
  const action = useAction();
  const state = useLive(useCallback(async () => {
    if (!taskId) throw new Error('Open bidding from a task.');
    const [{ profile, hero }, heroId] = await Promise.all([account(), identity()]);
    const client = requireSupabase();
    const task = checked(await client.from('tasks').select('id,title,description,task_number,booking_mode,status,assigned_hero_id,customer_budget_paise,estimated_duration_minutes,expires_at').eq('id', taskId).single()) as QuoteTask;
    const quotes = checked(await client.from('task_quotes').select('id,amount_paise,eta_minutes,duration_minutes,message,status,expires_at').eq('task_id', taskId).eq('hero_id', heroId)) as Quote[];
    const [requestMedia, proposalMedia] = await Promise.all([taskMedia(taskId), quoteMedia(quotes.map(quote => quote.id))]);
    return { profile, hero, task, quote: quotes[0], requestMedia, proposalMedia };
  }, [taskId]), { pollMs: 15000, ...(taskId ? { taskId } : {}), events: true });
  const data = state.data;
  const canSubmit = !!data && data.profile.status === 'active' && data.hero.is_online && data.task.booking_mode === 'quote' && ['requested', 'finding_hero'].includes(data.task.status) && !data.task.assigned_hero_id && !data.quote && (!data.task.expires_at || isUnexpired(data.task.expires_at));
  const pickAudio = () => void action.run(async () => {
    const picked = await DocumentPicker.getDocumentAsync({ type: 'audio/*', copyToCacheDirectory: true, multiple: false });
    if (!picked.canceled && picked.assets[0]) { validateQuoteAudio(picked.assets[0]); setAudio(picked.assets[0]); }
  });
  const uploadPendingAudio = async (pending: NonNullable<typeof pendingAudio>) => {
    await uploadQuoteAudio(pending.asset, pending.quoteId, pending.userId, pending.mediaId);
    setPendingAudio(null);
    setAudio(null);
    await state.reload(true);
  };
  const attachToExistingQuote = () => void action.run(async () => {
    if (!data?.quote || data.quote.status !== 'pending' || !audio) throw new Error('Select audio for a pending quote.');
    const currentHeroId = await identity();
    if (currentHeroId !== data.profile.id) throw new Error('Your session changed. Reload this task.');
    const pending = { asset: audio, quoteId: data.quote.id, mediaId: 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, char => { const n = Math.floor(Math.random() * 16); return (char === 'x' ? n : (n & 3) | 8).toString(16); }), userId: currentHeroId };
    setPendingAudio(pending);
    await uploadPendingAudio(pending);
  });
  const submit = () => void action.run(async () => {
    if (!data || !canSubmit || !taskId) throw new Error('This task is no longer accepting quotes. Refresh to see its status.');
    const rupees = amount.trim();
    if (!/^(?:[1-9]\d{0,7})(?:\.\d{1,2})?$/.test(rupees)) throw new Error('Enter a valid amount in rupees, up to two decimal places.');
    const paise = Math.round(Number(rupees) * 100);
    const etaMinutes = eta.trim() ? Number(eta.trim()) : null;
    const durationMinutes = duration.trim() ? Number(duration.trim()) : null;
    if (etaMinutes !== null && (!Number.isInteger(etaMinutes) || etaMinutes < 1 || etaMinutes > 1440)) throw new Error('Arrival time must be 1–1440 minutes.');
    if (durationMinutes !== null && (!Number.isInteger(durationMinutes) || durationMinutes < 1 || durationMinutes > 10080)) throw new Error('Work duration must be 1–10080 minutes.');
    if (message.trim().length > 500) throw new Error('Message must be 500 characters or less.');
    const currentHeroId = await identity();
    if (currentHeroId !== data.profile.id) throw new Error('Your session changed. Reload this task.');
    const expiresAt = Math.min(Date.now() + 24 * 60 * 60 * 1000, data.task.expires_at ? Date.parse(data.task.expires_at) : Infinity);
    if (expiresAt <= Date.now()) throw new Error('This task has expired.');
    const { data: inserted, error } = await requireSupabase().from('task_quotes').insert({ task_id: taskId, hero_id: currentHeroId, status: 'pending', amount_paise: paise, eta_minutes: etaMinutes, duration_minutes: durationMinutes, message: message.trim() || null, expires_at: new Date(expiresAt).toISOString() }).select('id').single();
    if (error) { await state.reload(true); throw new Error(error.code === '23505' ? 'You already submitted a quote for this task.' : error.message); }
    setSubmitted(true);
    await state.reload(true);
    if (audio && inserted?.id) {
      const pending = { asset: audio, quoteId: inserted.id, mediaId: 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, char => { const n = Math.floor(Math.random() * 16); return (char === 'x' ? n : (n & 3) | 8).toString(16); }), userId: currentHeroId };
      setPendingAudio(pending);
      await uploadPendingAudio(pending);
    }
  });
  return <Screen><Header title="Submit a quote" eyebrow={data?.task.task_number || 'TaskHero bid'} onBack={goBack} />
    <LoadState loading={state.loading && !data} error={state.error} reload={state.reload} />
    <ActionError error={action.error} />
    {data ? <>
      <Card><Text style={ui.title}>{data.task.title}</Text><Text style={ui.copy}>{data.task.description}</Text>{data.task.customer_budget_paise !== null ? <InfoRow label="Customer budget" value={`₹${(Number(data.task.customer_budget_paise) / 100).toLocaleString('en-IN')}`} /> : null}{data.task.estimated_duration_minutes ? <InfoRow label="Estimated duration" value={`${data.task.estimated_duration_minutes} min`} /> : null}</Card>
      {data.requestMedia.length ? <Card><Text style={ui.title}>Customer task media</Text><View style={ui.stack}>{data.requestMedia.map((media, index) => <MediaPlayer key={media.id} media={media} label={`Customer ${media.kind} ${index + 1}`} />)}</View></Card> : null}
      {data.quote ? <Notice title={data.quote.status === 'pending' ? 'Quote submitted' : `Quote ${data.quote.status}`}>{`₹${(Number(data.quote.amount_paise) / 100).toLocaleString('en-IN')} · ${data.quote.status === 'pending' ? `Valid until ${new Date(data.quote.expires_at).toLocaleString()}` : 'View the task for updates.'}`}</Notice> : null}
      {data.quote ? (() => { const media = data.proposalMedia[data.quote.id]; return media ? <Card><Text style={ui.title}>Your audio proposal</Text><MediaPlayer media={media} label="Your audio proposal" /></Card> : null; })() : null}
      {pendingAudio ? <Card><Text style={ui.title}>Audio proposal needs upload</Text><Text style={ui.copy}>Your quote was submitted. Retry attaching {pendingAudio.asset.name}.</Text><Button label={action.busy ? 'Uploading…' : 'Retry audio upload'} disabled={action.busy} onPress={() => void action.run(() => uploadPendingAudio(pendingAudio))} /></Card> : null}
      {data.quote?.status === 'pending' && !data.proposalMedia[data.quote.id] && !pendingAudio ? <Card><View style={ui.stack}><Text style={ui.title}>Add an audio proposal</Text><Button label={audio ? `Audio: ${audio.name}` : 'Select audio'} variant="secondary" disabled={action.busy} onPress={pickAudio} />{audio ? <Button label={action.busy ? 'Uploading…' : 'Upload audio proposal'} disabled={action.busy} onPress={attachToExistingQuote} /> : null}</View></Card> : null}
      {submitted && !data.quote ? <Notice title="Quote sent">Your offer was submitted. Refresh if it has not appeared yet.</Notice> : null}
      {data.quote?.status === 'accepted' ? <Button label="Open customer chat" onPress={() => router.push({ pathname: '/hero/chat', params: { taskId: data.task.id } })} /> : null}
      {!canSubmit && !data.quote ? <Notice title="Bidding unavailable">This task is unavailable, already assigned, or your TaskHero account is not active and online.</Notice> : null}
      {canSubmit ? <Card><View style={ui.stack}>
        <Field value={amount} onChange={setAmount} placeholder="Your quote in rupees" numeric maxLength={11} />
        <Field value={eta} onChange={setEta} placeholder="Minutes until arrival (optional)" numeric maxLength={4} />
        <Field value={duration} onChange={setDuration} placeholder="Work duration in minutes (optional)" numeric maxLength={5} />
        <Field value={message} onChange={setMessage} placeholder="Message to customer (optional)" multiline maxLength={500} />
        <Button label={audio ? `Audio: ${audio.name}` : 'Attach audio proposal (optional)'} variant="secondary" disabled={action.busy} onPress={pickAudio} />
        {audio ? <Button label="Remove audio" variant="secondary" disabled={action.busy} onPress={() => setAudio(null)} /> : null}
        <Text style={ui.copy}>Your quote is valid for up to 24 hours, or until this task expires. The customer chooses whether to accept it.</Text>
        <Button label={action.busy ? 'Submitting…' : 'Submit quote'} disabled={action.busy || !amount.trim()} onPress={submit} />
      </View></Card> : null}
      <Button label="View task" variant="secondary" onPress={() => router.replace({ pathname: '/hero/task', params: { taskId: data.task.id } })} />
    </> : null}
  </Screen>;
}

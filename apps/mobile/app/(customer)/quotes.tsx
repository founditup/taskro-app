import { useCallback, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Text, View } from 'react-native';
import { Body, Button, Card, Header, Screen } from '../../src/features/customer/ui';
import { colors } from '../../src/features/customer/theme';
import { LoadState, money, rows, statusLabel, userId, useLive, type Task } from '../../src/features/customer/live';
import { MediaPlayer, quoteMedia, taskMedia } from '../../src/features/hero/quoteMedia';
import { requireSupabase } from '../../src/lib/supabase';

type Quote = { id: string; task_id: string; hero_id: string; status: string; amount_paise: number; eta_minutes: number | null; duration_minutes: number | null; message: string | null; expires_at: string; created_at: string };
type Hero = { id: string; full_name: string };
type HeroStats = { user_id: string; verification_badge: boolean; rating_average: number; rating_count: number; completed_tasks: number; bio: string | null };
const isUnexpired = (expiresAt: string) => Date.parse(expiresAt) > Date.now();

export default function Quotes() {
  const params = useLocalSearchParams<{ taskId?: string | string[] }>();
  const taskId = Array.isArray(params.taskId) ? params.taskId[0] : params.taskId;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const result = useLive(useCallback(async () => {
    if (!taskId) throw new Error('Open quotes from a task.');
    const client = requireSupabase();
    const owner = await userId();
    const tasks = await rows<Task>(client.from('tasks').select('id,title,task_number,status,booking_mode,assigned_hero_id').eq('id', taskId).eq('customer_id', owner));
    const task = tasks[0];
    if (!task) throw new Error('This task is unavailable.');
    const quotes = await rows<Quote>(client.from('task_quotes').select('id,task_id,hero_id,status,amount_paise,eta_minutes,duration_minutes,message,expires_at,created_at').eq('task_id', task.id).order('amount_paise'));
    const [requestMedia, proposalMedia] = await Promise.all([taskMedia(task.id), quoteMedia(quotes.map(quote => quote.id))]);
    const heroIds = [...new Set(quotes.map(quote => quote.hero_id))];
    const [heroes, stats] = heroIds.length ? await Promise.all([
      rows<Hero>(client.from('profiles').select('id,full_name').in('id', heroIds)),
      rows<HeroStats>(client.from('hero_profiles').select('user_id,verification_badge,rating_average,rating_count,completed_tasks,bio').in('user_id', heroIds)),
    ]) : [[], []];
    return { task, quotes, heroes, stats, requestMedia, proposalMedia };
  }, [taskId]), ['tasks', 'task_quotes', 'task_media', 'quote_media']);
  const task = result.data?.task;
  const canChoose = !!task && task.booking_mode === 'quote' && !task.assigned_hero_id && ['requested', 'finding_hero'].includes(task.status);
  const choose = async (quote: Quote) => {
    if (!canChoose || busy || quote.status !== 'pending' || !isUnexpired(quote.expires_at)) return;
    if (selectedId !== quote.id) { setSelectedId(quote.id); return; }
    setBusy(true); setError('');
    try {
      const { data, error: failure } = await requireSupabase().rpc('accept_task_quote', { p_quote_id: quote.id });
      if (failure) throw new Error(failure.message);
      const acceptedTaskId = typeof data === 'string' ? data : data && typeof data === 'object' && 'id' in data && typeof data.id === 'string' ? data.id : taskId;
      setSelectedId(null);
      await result.refresh();
      router.replace({ pathname: '/(customer)/messages', params: { task: acceptedTaskId } });
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not accept this quote. Refresh and try again.'); await result.refresh(); }
    finally { setBusy(false); }
  };
  return <Screen><Header title="TaskHero quotes" subtitle={task?.task_number || 'Compare offers'} /><LoadState {...result} onRetry={result.refresh} />
    {task && !result.error ? <>
      <Card><Text style={{ color: colors.ink, fontSize: 18, fontWeight: '700' }}>{task.title}</Text><Body muted>{canChoose ? 'Choose the offer that works for you. The TaskHero is assigned after you confirm.' : `Task status: ${statusLabel(task.status)}`}</Body></Card>
      {task.assigned_hero_id ? <Button label="Chat with your selected TaskHero" onPress={() => router.push({ pathname: '/(customer)/messages', params: { task: task.id } })} /> : null}
      {result.data?.requestMedia.length ? <Card><Text style={{ color: colors.ink, fontSize: 17, fontWeight: '700' }}>Your task media</Text><View style={{ gap: 12 }}>{result.data.requestMedia.map((media, index) => <MediaPlayer key={media.id} media={media} label={`Your ${media.kind} ${index + 1}`} />)}</View></Card> : null}
      {task.booking_mode !== 'quote' ? <Card><Body muted>This task does not use quotes.</Body></Card> : null}
      {task.booking_mode === 'quote' && !result.data?.quotes.length ? <Card><Body muted>No quotes yet. Check back soon.</Body></Card> : null}
      {result.data?.quotes.map(quote => {
        const hero = result.data?.heroes.find(item => item.id === quote.hero_id);
        const stats = result.data?.stats.find(item => item.user_id === quote.hero_id);
        const proposal = result.data?.proposalMedia[quote.id];
        const available = canChoose && quote.status === 'pending' && isUnexpired(quote.expires_at);
        return <Card key={quote.id}><View style={{ gap: 7 }}>
          <Text style={{ color: colors.ink, fontSize: 17, fontWeight: '700' }}>{hero?.full_name || 'TaskHero'}{stats?.verification_badge ? ' · Verified' : ''}</Text>
          <Text style={{ color: colors.green, fontSize: 22, fontWeight: '800' }}>{money(quote.amount_paise)}</Text>
          <Body muted>{stats?.rating_count ? `★ ${Number(stats.rating_average).toFixed(1)} · ${stats.rating_count} ratings · ` : ''}{stats?.completed_tasks ?? 0} tasks completed</Body>
          {stats?.bio ? <Body>{stats.bio}</Body> : null}
          {quote.eta_minutes ? <Body muted>Can arrive in about {quote.eta_minutes} min</Body> : null}
          {quote.duration_minutes ? <Body muted>Estimated work: {quote.duration_minutes} min</Body> : null}
          {quote.message ? <Body>{quote.message}</Body> : null}
          {proposal ? <><Body muted>Audio proposal</Body><MediaPlayer media={proposal} label={`Audio proposal from ${hero?.full_name || 'TaskHero'}`} /></> : null}
          <Body muted>{available ? `Valid until ${new Date(quote.expires_at).toLocaleString()}` : statusLabel(quote.status === 'pending' ? 'expired' : quote.status)}</Body>
          {available ? <Button label={busy && selectedId === quote.id ? 'Accepting…' : selectedId === quote.id ? 'Confirm this TaskHero' : 'Choose this quote'} disabled={busy} onPress={() => void choose(quote)} /> : null}
          {selectedId === quote.id && available ? <Button label="Keep comparing" variant="secondary" disabled={busy} onPress={() => setSelectedId(null)} /> : null}
        </View></Card>;
      })}
      {error ? <Text accessibilityRole="alert" style={{ color: colors.danger }}>{error}</Text> : null}
      <Button label="Back to task" variant="ghost" onPress={() => router.replace({ pathname: '/(customer)/track', params: { id: task.id } })} />
    </> : null}
  </Screen>;
}

import { useCallback, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Body, Button, Card, Field, Header, Screen, Segmented } from '../../src/features/customer/ui';
import { colors } from '../../src/features/customer/theme';
import { useLive, rows, userId, useTasks, isSubmittedTask, LoadState, terminal, statusLabel } from '../../src/features/customer/live';
import { requireSupabase } from '../../src/lib/supabase';
type Ticket = {
    id: string;
    subject: string;
    description: string;
    status: string;
    created_at: string;
};
export default function Support() {
    const { task } = useLocalSearchParams<{
        task?: string;
    }>();
    const tasks = useTasks();
    const result = useLive(useCallback(async () => rows<Ticket>(requireSupabase().from('support_tickets').select('id,subject,description,status,created_at').eq('requester_id', await userId()).order('created_at', { ascending: false })), []), ['support_tickets']);
    const [category, setCategory] = useState('Task'), [subject, setSubject] = useState(''), [description, setDescription] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState('');
    const linked = tasks.data?.find(t => t.id === task);
    const active = linked || tasks.data?.find(t => !terminal.includes(t.status) && isSubmittedTask(t));
    const submit = async () => { if (busy)
        return; setBusy(true); setError(''); try {
        if (subject.trim().length < 3 || description.trim().length < 3)
            throw new Error('Enter a subject and details for support.');
        if (task && !linked)
            throw new Error('The selected task is unavailable.');
        await rows(requireSupabase().from('support_tickets').insert({ requester_id: await userId(), task_id: linked?.id || null, category: category.toLowerCase(), subject: subject.trim(), description: description.trim(), priority: category === 'Safety' ? 1 : 2 }).select('id'));
        setSubject('');
        setDescription('');
        await result.refresh();
    }
    catch (e) {
        setError(e instanceof Error ? e.message : 'Unable to create ticket.');
    }
    finally {
        setBusy(false);
    } };
    return <Screen><Header title="Help & support"/><Button label="Read the Get Help guide" variant="secondary" onPress={() => { void Linking.openURL('https://taskro-admin.vercel.app/docs/customer').catch(() => setError('Unable to open the guide. Please try again.')); }}/><View style={styles.intro}><Text style={styles.eyebrow}>WE’RE HERE FOR YOU</Text><Text style={styles.title}>How can we help?</Text><Text style={styles.body}>Send your issue to our support team.</Text></View><LoadState {...tasks} onRetry={tasks.refresh}/>{active && !tasks.error && <Card tint={colors.peach}><View style={styles.live}><View style={{ flex: 1 }}><Text style={styles.liveTitle}>{active.task_number}</Text><Text style={styles.liveSub}>{statusLabel(active.status)} · {active.title}</Text></View><Pressable onPress={() => router.push({ pathname: '/(customer)/track', params: { id: active.id } })}><Text style={styles.view}>View</Text></Pressable></View></Card>}<Card><Segmented items={['Task', 'Payments', 'Safety', 'Account']} value={category} onChange={setCategory}/>{linked && <Body muted>Linked to {linked.task_number}</Body>}<Field label="Subject" value={subject} onChangeText={setSubject}/><Field label="What happened?" multiline value={description} onChangeText={setDescription}/>{error && <Body>{error}</Body>}<Button label={busy ? 'Sending…' : 'Create support ticket'} disabled={busy || tasks.loading || !!tasks.error} onPress={() => { void submit(); }}/></Card><Text style={styles.ticketTitle}>Your support tickets</Text><LoadState {...result} empty={!result.data?.length ? 'No support tickets yet.' : undefined} onRetry={result.refresh}/>{!result.error && result.data?.map(ticket => <Card key={ticket.id}><Text style={styles.ticketTitle}>{ticket.subject}</Text><Text style={styles.ticketBody}>{statusLabel(ticket.status)} · {new Date(ticket.created_at).toLocaleString()}</Text><Body>{ticket.description}</Body><Text style={styles.ticketBody}>{ticket.id}</Text></Card>)}</Screen>;
}
const styles = StyleSheet.create({ intro: { gap: 7 }, eyebrow: { color: colors.green, fontSize: 11, fontWeight: "700", letterSpacing: 1.4 }, title: { color: colors.ink, fontSize: 31, fontWeight: "700", letterSpacing: -.7 }, body: { color: colors.muted }, live: { flexDirection: 'row', alignItems: 'center', gap: 11 }, liveDot: { width: 11, height: 11, borderRadius: 6, backgroundColor: '#58A876' }, liveTitle: { color: colors.ink, fontWeight: "700" }, liveSub: { color: colors.muted, fontSize: 11, marginTop: 3 }, view: { color: colors.green, fontWeight: "700" }, topic: { flexDirection: 'row', alignItems: 'center', minHeight: 69, gap: 12 }, border: { borderTopWidth: 1, borderTopColor: colors.line }, topicIcon: { width: 40, height: 40, borderRadius: 13, backgroundColor: colors.canvas, alignItems: 'center', justifyContent: 'center' }, topicIconText: { color: colors.green, fontSize: 18, fontWeight: "700" }, topicTitle: { color: colors.ink, fontWeight: "700" }, topicSub: { color: colors.muted, fontSize: 11, marginTop: 3 }, chev: { color: colors.muted, fontSize: 24 }, ticket: { borderWidth: 1, borderColor: colors.line, borderStyle: 'dashed', borderRadius: 18, padding: 17 }, ticketTitle: { color: colors.ink, fontWeight: "700" }, ticketBody: { color: colors.muted, fontSize: 12, marginTop: 4 }, ticketLink: { color: colors.green, fontWeight: "700", marginTop: 10 }, hours: { color: colors.muted, fontSize: 10, textAlign: 'center' } });

import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { ActivityIndicator, Text, View } from 'react-native';
import { requireSupabase } from '../../lib/supabase';
import { Body, Button, Card } from './ui';
import { colors } from './theme';
export type Category = {
    id: string;
    slug: string;
    name: Record<string, string>;
    description: Record<string, string>;
};
export type Stop = {
    id: string;
    sequence_no: number;
    kind: string;
    latitude: number;
    longitude: number;
    address_snapshot: {
        label?: string;
        address_line1?: string;
        google_maps_url?: string;
        google_maps_embed_url?: string;
    };
};
export type Task = {
    id: string;
    task_number: string;
    pricing_status?: string | null;
    approval_status?: 'pending' | 'approved' | 'rejected' | null;
    approval_requested_at?: string | null;
    title: string;
    description: string;
    status: string;
    payment_method: string;
    timing: string;
    booking_mode: string;
    version: number;
    assigned_hero_id: string | null;
    idempotency_key: string | null;
    created_at: string;
    task_stops: Stop[];
};
export const terminal = ['completed', 'payment_released', 'rated', 'cancelled', 'expired', 'failed', 'refunded'];
export const statusLabel = (status: string) => status.replace(/_/g, ' ');
const pricingLabels: Record<string, string> = {
    pending: 'Awaiting admin approval',
    question: 'Admin has a question',
    offered: 'Price ready for review',
    rejected: 'Price rejected',
};
type TaskState = Pick<Task, 'status' | 'pricing_status' | 'approval_status' | 'approval_requested_at'>;
export function isSubmittedTask(task: TaskState) {
    return task.status !== 'draft' || !!task.approval_requested_at || Object.hasOwn(pricingLabels, task.pricing_status ?? '');
}
export function taskStatusLabel(task: TaskState) {
    if (!terminal.includes(task.status) && (task.status !== 'draft' || isSubmittedTask(task))) {
        if (task.approval_status === 'pending' && !['question', 'offered'].includes(task.pricing_status ?? '')) return 'Awaiting admin approval';
        if (task.approval_status === 'rejected') return 'Admin declined this task';
    }
    if (task.status === 'draft' && task.pricing_status && isSubmittedTask(task))
        return pricingLabels[task.pricing_status];
    return statusLabel(task.status);
}
export const money = (paise: number | string) => `₹${(Number(paise) / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
export const stopLabel = (stop: Stop) => stop.address_snapshot.label || stop.address_snapshot.address_line1 || 'Task location';
export function uuid() { return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.floor(Math.random() * 16); return (c === 'x' ? r : (r & 3) | 8).toString(16); }); }
export async function userId() {
    const { data, error } = await requireSupabase().auth.getUser();
    if (error)
        throw error;
    if (!data.user)
        throw new Error('Sign in to view your customer account.');
    return data.user.id;
}
export async function rows<T>(query: PromiseLike<{
    data: unknown;
    error: {
        message: string;
    } | null;
}>): Promise<T[]> {
    const { data, error } = await query;
    if (error)
        throw new Error(error.message);
    return (data ?? []) as T[];
}
export function useLive<T>(query: () => Promise<T>, tables: string[] = []) {
    const [data, setData] = useState<T>();
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const generation = useRef(0);
    const refresh = useCallback(async () => {
        const current = ++generation.current;
        setError('');
        try {
            const next = await query();
            if (current === generation.current)
                setData(next);
        }
        catch (e) {
            if (current === generation.current)
                setError(e instanceof Error ? e.message : 'Unable to load data.');
        }
        finally {
            if (current === generation.current)
                setLoading(false);
        }
    }, [query]);
    useFocusEffect(useCallback(() => {
        setData(undefined);
        setLoading(true);
        void refresh();
        // Polling also covers tables that are not enabled in the Realtime publication.
        const timer = setInterval(() => { void refresh(); }, 15000);
        return () => { clearInterval(timer); generation.current++; };
    }, [refresh]));
    const tableKey = tables.join(',');
    useEffect(() => {
        let client;
        try {
            client = requireSupabase();
        }
        catch {
            return;
        }
        const channel = client.channel(`customer-${uuid()}`);
        tableKey.split(',').filter(Boolean).forEach(table => channel.on('postgres_changes', { event: '*', schema: 'public', table }, () => { void refresh(); }));
        channel.subscribe();
        const { data: auth } = client.auth.onAuthStateChange(() => { generation.current++; setData(undefined); setLoading(true); void refresh(); });
        return () => { auth.subscription.unsubscribe(); void client.removeChannel(channel); };
    }, [refresh, tableKey]);
    return { data, loading, error, refresh };
}
export function LoadState({ loading, error, empty, onRetry }: {
    loading: boolean;
    error: string;
    empty?: string | undefined;
    onRetry: () => void;
}) {
    if (loading)
        return <Card><ActivityIndicator color={colors.green}/><Body muted>Loading…</Body></Card>;
    if (error)
        return <Card><Body>{error}</Body><Button label="Try again" variant="secondary" onPress={onRetry}/></Card>;
    return empty ? <Card><Body muted>{empty}</Body></Card> : null;
}
export function useCategories() { return useLive(useCallback(() => rows<Category>(requireSupabase().from('categories').select('id,slug,name,description').eq('is_active', true).order('sort_order')), []), ['categories']); }
export function useTasks() { return useLive(useCallback(async () => rows<Task>(requireSupabase().from('tasks').select('*,task_stops(*)').eq('customer_id', await userId()).order('created_at', { ascending: false })), []), ['tasks', 'task_stops']); }
export function LiveTaskCard({ task }: {
    task: Task;
}) {
    const stops = [...task.task_stops].sort((a, b) => a.sequence_no - b.sequence_no);
    return <Card><View style={{ gap: 9 }}><Text style={{ color: colors.green, fontWeight: '700', textTransform: 'capitalize' }}>{taskStatusLabel(task)}</Text><Text style={{ color: colors.ink, fontSize: 18, fontWeight: '700' }}>{task.title}</Text><Body muted>{task.task_number} · {new Date(task.created_at).toLocaleDateString()}</Body>{task.payment_method === 'online' && task.status === 'payment_pending' ? <Body muted>Online payment awaiting admin confirmation · View Payments for instructions</Body> : task.payment_method === 'cash' ? <Body muted>Cash booking</Body> : null}{stops.map(stop => <Body key={stop.id}>{stopLabel(stop)}</Body>)}</View></Card>;
}

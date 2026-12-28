import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { ActivityIndicator, AppState, Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { supabase } from '../../../lib/supabase';
import { Button, Card } from './HeroUI';
import { heroColors as c, heroFont } from '../theme';

export function useLive<T>(loader: () => Promise<T>, options: { pollMs?: number; taskId?: string; events?: boolean; notificationUserId?: string } = {}) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const sequence = useRef(0);
  const reload = useCallback(async (quiet = false) => {
    const request = ++sequence.current;
    if (quiet) setRefreshing(true); else setLoading(true);
    try { const value = await loader(); if (request === sequence.current) { setData(value); setError(''); } }
    catch (e) { if (request === sequence.current) setError(errorText(e)); }
    finally { if (request === sequence.current) { setLoading(false); setRefreshing(false); } }
  }, [loader]);
  const { pollMs, taskId, events, notificationUserId } = options;
  useFocusEffect(useCallback(() => {
    void reload();
    const refresh = () => { if (Platform.OS === 'web' || AppState.currentState === 'active') void reload(true); };
    const timer = pollMs ? setInterval(refresh, pollMs) : undefined;
    const appState = AppState.addEventListener('change', state => { if (state === 'active') void reload(true); });
    const channel = events && supabase ? supabase.channel(`hero-task-events-${Math.random()}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'task_events', ...(taskId ? { filter: `task_id=eq.${taskId}` } : {}) }, refresh).subscribe() : null;
    const notifications = notificationUserId && supabase ? supabase.channel(`hero-notifications-${notificationUserId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${notificationUserId}` }, refresh).subscribe() : null;
    return () => { sequence.current++; if (timer) clearInterval(timer); appState.remove(); if (channel) void supabase?.removeChannel(channel); if (notifications) void supabase?.removeChannel(notifications); };
  }, [reload, pollMs, taskId, events, notificationUserId]));
  return { data, loading, refreshing, error, reload };
}
export function errorText(e: unknown) { return e instanceof Error ? e.message : 'Something went wrong. Please try again.'; }
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const run = async (action: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError('');
    try { await action(); } catch (e) { setError(errorText(e)); }
    finally { lock.current = false; setBusy(false); }
  };
  return { busy, error, run };
}
export function LoadState({ loading, error, reload }: { loading: boolean; error: string; reload: () => Promise<void> }) {
  if (loading) return <Card><View style={ui.row}><ActivityIndicator color={c.primary} /><Text style={ui.copy}>Loading your account…</Text></View></Card>;
  if (error) return <Card><Text accessibilityRole="alert" style={ui.error}>{error}</Text><Button label="Try again" variant="secondary" onPress={() => void reload()} /></Card>;
  return null;
}
export function Notice({ title, children }: { title: string; children: string }) {
  return <Card><Text style={ui.title}>{title}</Text><Text style={ui.copy}>{children}</Text></Card>;
}
export function ActionError({ error }: { error: string }) { return error ? <Text accessibilityRole="alert" style={ui.error}>{error}</Text> : null; }
export function Field({ value, onChange, placeholder, multiline = false, numeric = false, maxLength }: { value: string; onChange: (value: string) => void; placeholder: string; multiline?: boolean; numeric?: boolean; maxLength?: number }) {
  return <TextInput accessibilityLabel={placeholder} value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={c.muted} multiline={multiline} keyboardType={numeric ? 'number-pad' : 'default'} maxLength={maxLength} style={[ui.input, multiline && { minHeight: 100, textAlignVertical: 'top' }]} />;
}
export const ui = StyleSheet.create({
  title: { color: c.ink, fontFamily: heroFont, fontSize: 18, lineHeight: 25, letterSpacing: -0.35, fontWeight: '700', marginBottom: 6 },
  copy: { color: c.muted, fontFamily: heroFont, fontSize: 14, lineHeight: 22, marginVertical: 5 },
  error: { color: c.danger, fontSize: 14, lineHeight: 21, marginVertical: 10 },
  row: { flexDirection: 'row', gap: 14, alignItems: 'center' },
  stack: { gap: 12 },
  input: { color: c.ink, backgroundColor: c.surface, borderColor: c.line, borderWidth: 1, borderRadius: 14, padding: 16, minHeight: 52, fontSize: 15 },
  bubble: { borderRadius: 16, padding: 16, backgroundColor: c.surface, borderWidth: 1, borderColor: c.line, maxWidth: '90%' },
  ownBubble: { backgroundColor: c.primarySoft, alignSelf: 'flex-end' },
});

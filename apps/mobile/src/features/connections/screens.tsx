import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Image, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useFocusEffect, type Href } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, font } from '../customer/theme';
import { blockConnection, discoverHeroes, listConnections, requestFriend, respondToRequest, type Role } from './data';
import { Avatar } from '../profile/Avatar';
import { useSafeBack } from '../../lib/useSafeBack';
import { cancelPendingRequest } from './cancel';
import PeerConversation from './PeerConversation';

function useFocusedData<T>(load: () => Promise<T>, interval = 12000) {
  const [data, setData] = useState<T>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const sequence = useRef(0);
  const refresh = useCallback(async (quiet = false) => {
    const current = ++sequence.current;
    if (!quiet) setLoading(true);
    try { const next = await load(); if (current === sequence.current) { setData(next); setError(''); } }
    catch (cause) { if (current === sequence.current) { setData(undefined); setError(cause instanceof Error ? cause.message : 'Could not load data.'); } }
    finally { if (current === sequence.current) setLoading(false); }
  }, [load]);
  useFocusEffect(useCallback(() => {
    void refresh();
    const timer = setInterval(() => { void refresh(true); }, interval);
    return () => { clearInterval(timer); sequence.current++; };
  }, [refresh, interval]));
  return { data, loading, error, refresh };
}

function Action({ label, onPress, disabled = false, secondary = false, danger = false }: { label: string; onPress: () => void; disabled?: boolean; secondary?: boolean; danger?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={[styles.action, secondary && styles.actionSecondary, danger && { backgroundColor: colors.danger }, disabled && styles.disabled]}><Text style={[styles.actionText, secondary && styles.actionTextSecondary, danger && { color: colors.white }]}>{label}</Text></Pressable>;
}

function State({ loading, error, onRetry }: { loading: boolean; error: string; onRetry: () => void }) {
  if (loading) return <ActivityIndicator color={colors.green} style={styles.state} />;
  if (error) return <View style={styles.card}><Text accessibilityRole="alert" style={styles.error}>{error}</Text><Action label="Try again" onPress={onRetry} secondary /></View>;
  return null;
}

export function ConnectionsScreen({ role }: { role: Role }) {
  const list = useFocusedData(useCallback(() => listConnections(role), [role]));
  const discovery = useFocusedData(useCallback(() => role === 'customer' ? discoverHeroes() : Promise.resolve([]), [role]), 30000);
  const [search, setSearch] = useState('');
  const [expandedHero, setExpandedHero] = useState<string | null>(null);
  const goBack = useSafeBack(role);
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState('');
  const [confirmBlock, setConfirmBlock] = useState<string | null>(null);
  const act = async (id: string, work: () => Promise<void>) => {
    if (busy) return;
    setBusy(id); setActionError('');
    try { await work(); await list.refresh(true); return true; }
    catch (cause) { setActionError(cause instanceof Error ? cause.message : 'Could not update the request.'); }
    finally { setBusy(null); }
    return false;
  };
  const connectedHeroIds = new Set(list.data?.connections.map(item => item.hero_id) ?? []);
  const heroes = discovery.data?.filter(item => !connectedHeroIds.has(item.hero.user_id) && `${item.person.full_name} ${item.hero.bio || ''}`.toLowerCase().includes(search.trim().toLowerCase())) ?? [];
  const openChat = (id: string) => router.push(`${role === 'hero' ? '/hero' : '/(customer)'}/direct-chat?connection=${encodeURIComponent(id)}` as Href);
  const openTaskChats = () => router.push((role === 'hero' ? '/hero/chat' : '/(customer)/messages') as Href);
  return <SafeAreaView style={styles.safe}><ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
    <View style={styles.header}><Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={goBack}><Ionicons name="arrow-back" size={24} color={colors.ink} /></Pressable><View><Text style={styles.title}>{role === 'hero' ? 'Customer enquiries' : 'Find TaskHeroes'}</Text><Text style={styles.subtitle}>{role === 'hero' ? 'Discuss the details before taking on work' : 'Meet the person behind your next task'}</Text></View></View>
    <View style={styles.card}><Text style={styles.name}>Assigned-task conversations</Text><Text style={styles.detail}>Messages about booked tasks live in the task inbox.</Text><Action label="Open task chats" onPress={openTaskChats} secondary /></View>
    {role === 'hero' ? <Text style={styles.detail}>Accept an enquiry to discuss requirements, availability and pricing. Chatting does not assign a task or confirm a payment.</Text> : null}
    {actionError ? <Text accessibilityRole="alert" style={styles.error}>{actionError}</Text> : null}
    {role === 'customer' ? <View style={styles.card}><Text style={styles.name}>Ask first. Book when you’re ready.</Text><Text style={styles.detail}>Browse a TaskHero’s profile and request a conversation. Once they accept, share your task brief, ask questions or request a quote in chat. Confirm the work through a task booking.</Text></View> : null}
    <Text style={styles.section}>{role === 'hero' ? 'Enquiries & conversations' : 'Your enquiries & conversations'}</Text>
    <State loading={list.loading} error={list.error} onRetry={() => { void list.refresh(); }} />
    {!list.loading && !list.error && !list.data?.connections.length ? <View style={{ alignItems: 'center', paddingVertical: 16 }}><Image source={require('../../../assets/ui-lime/chat-empty.png')} style={{ width: 180, height: 160 }} resizeMode="contain" accessibilityLabel="Chat bubbles illustration" /><Text style={styles.name}>Your people, all in one place</Text><Text style={styles.empty}>No connections yet.</Text></View> : null}
    {!list.error && list.data?.connections.map(connection => {
      const otherId = role === 'hero' ? connection.customer_id : connection.hero_id;
      const person = list.data?.people.get(otherId);
      return <View key={connection.id} style={styles.card}><Text style={styles.name}>{person?.full_name ?? (role === 'hero' ? 'Customer' : 'TaskHero')}</Text><Text style={styles.detail}>{connection.status === 'pending' ? role === 'hero' ? 'New enquiry · accept to discuss' : 'Enquiry sent · awaiting TaskHero' : connection.status === 'accepted' ? 'Ready to chat · discuss scope and price' : connection.status === 'declined' ? 'Request closed' : 'Blocked'}</Text>
        {connection.status === 'pending' && role === 'hero' ? <View style={styles.actions}><Action label={busy === connection.id ? 'Working…' : 'Accept & chat'} disabled={!!busy} onPress={() => { void act(connection.id, () => respondToRequest(connection.id, 'accepted')).then(ok => { if (ok) openChat(connection.id); }); }} /><Action label="Decline" secondary disabled={!!busy} onPress={() => { void act(connection.id, () => respondToRequest(connection.id, 'declined')); }} /></View> : null}
        {connection.status === 'pending' && role === 'customer' ? <Action label={busy === connection.id ? 'Cancelling…' : 'Cancel request'} secondary disabled={!!busy} onPress={() => { void act(connection.id, () => cancelPendingRequest(connection)); }} /> : null}
        {connection.status === 'accepted' ? <><View style={styles.actions}><Action label="Message / discuss quote" onPress={() => openChat(connection.id)} /><Action label="Block" secondary onPress={() => setConfirmBlock(connection.id)}/></View>{confirmBlock === connection.id && <><Text style={styles.detail}>Blocking closes this connection and stops future chat and calls. Only support can reopen it.</Text><View style={styles.actions}><Action label="Confirm block" danger disabled={!!busy} onPress={() => void act(connection.id, async () => { await blockConnection(role, connection.id); setConfirmBlock(null); })}/><Action label="Keep connected" secondary onPress={() => setConfirmBlock(null)}/></View></>}</> : null}
      </View>;
    })}
    {role === 'customer' ? <><Text style={styles.section}>Discover TaskHeroes</Text><TextInput accessibilityLabel="Search TaskHeroes" placeholder="Search by name or expertise" value={search} onChangeText={setSearch} style={styles.input} /><State loading={discovery.loading} error={discovery.error} onRetry={() => { void discovery.refresh(); }} />
      {!discovery.loading && !discovery.error && !heroes.length ? <Text style={styles.empty}>No available TaskHeroes found.</Text> : null}
      {!discovery.error && heroes.map(({ hero, person }) => <View key={hero.user_id} style={styles.card}><View style={{flexDirection: 'row', alignItems: 'center', gap: 12}}><Avatar name={person.full_name} path={person.avatar_path} size={48}/><Text style={styles.name}>{person.full_name}</Text></View><Text style={styles.detail}>{hero.kyc_status === 'approved' ? 'Verified TaskHero' : 'TaskHero · identity not verified'} · {hero.completed_tasks} tasks completed{hero.rating_count ? ` · ${Number(hero.rating_average).toFixed(1)} ★` : ''}</Text>{hero.bio ? <Text style={styles.detail}>{hero.bio}</Text> : null}<Action label={expandedHero === hero.user_id ? 'Hide profile details' : 'View profile'} secondary onPress={() => setExpandedHero(expandedHero === hero.user_id ? null : hero.user_id)}/>{expandedHero === hero.user_id ? <View style={{gap: 8}}><Text style={styles.name}>About this TaskHero</Text><Text style={styles.detail}>{hero.bio || 'Ask this TaskHero about their experience and the services they offer.'}</Text><Text style={styles.detail}>Discuss availability, task requirements and a quote in your private chat after they accept. Use in-app messaging and calls to stay in touch.</Text></View> : null}<Action label={busy === hero.user_id ? 'Sending…' : 'Request to chat / ask for a quote'} disabled={!!busy} onPress={() => { void act(hero.user_id, () => requestFriend(hero.user_id)); }} /></View>)}
    </> : null}
  </ScrollView></SafeAreaView>;
}

export function DirectChatScreen({ role }: { role: Role }) {
  return <PeerConversation role={role}/>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.white }, flex: { flex: 1 }, content: { padding: 20, paddingBottom: 40, gap: 12 }, header: { paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 16, borderBottomWidth: 1, borderBottomColor: colors.line }, back: { color: colors.ink, fontSize: 32, lineHeight: 36 }, title: { color: colors.ink, fontFamily: font, fontSize: 34, letterSpacing: -1.2, fontWeight: '800' }, subtitle: { fontFamily: font, color: colors.muted, fontSize: 13 }, section: { fontFamily: font, color: colors.ink, fontSize: 19, fontWeight: '700', marginTop: 16 }, card: { borderWidth: 1, borderColor: colors.line, borderRadius: 24, padding: 20, gap: 10, backgroundColor: colors.surface }, name: { fontFamily: font, color: colors.ink, fontSize: 17, fontWeight: '700' }, detail: { fontFamily: font, color: colors.muted, fontSize: 13, lineHeight: 19 }, actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, action: { backgroundColor: colors.lime, minHeight: 44, justifyContent: 'center', paddingHorizontal: 20, paddingVertical: 11, borderRadius: 24, alignSelf: 'flex-start' }, actionSecondary: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line }, actionText: { fontFamily: font, color: colors.ink, fontWeight: '700' }, actionTextSecondary: { color: colors.green }, disabled: { opacity: .45 }, input: { fontFamily: font, borderWidth: 1, borderColor: colors.line, borderRadius: 12, padding: 14, color: colors.ink }, state: { margin: 20 }, error: { color: colors.danger, fontSize: 14 }, empty: { fontFamily: font, color: colors.muted, fontSize: 14, paddingVertical: 12 }, messages: { padding: 20, gap: 10, flexGrow: 1 }, bubble: { backgroundColor: colors.mint, borderRadius: 16, padding: 12, maxWidth: '85%', alignSelf: 'flex-start' }, ownBubble: { backgroundColor: colors.green, alignSelf: 'flex-end' }, message: { color: colors.ink, fontSize: 15 }, ownMessage: { color: colors.white }, timestamp: { color: colors.muted, fontSize: 10, marginTop: 5 }, composer: { flexDirection: 'row', gap: 8, alignItems: 'flex-end', borderTopWidth: 1, borderTopColor: colors.line, padding: 12 }, composeInput: { flex: 1, minHeight: 44, maxHeight: 120, borderWidth: 1, borderColor: colors.line, borderRadius: 12, padding: 10, color: colors.ink },
});

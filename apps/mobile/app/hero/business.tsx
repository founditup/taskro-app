import { Redirect } from 'expo-router';
import { useAuth } from '../../src/lib/auth';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Body, Button, Card, Field, Header, Screen, Segmented } from '../../src/features/customer/ui';
import { colors, font, radius, shadow } from '../../src/features/customer/theme';
import { useCategories, useLive, rows, userId, money, LoadState, statusLabel } from '../../src/features/customer/live';
import { useProviders } from '../../src/features/customer/providers';
import { requireSupabase } from '../../src/lib/supabase';
export default function BusinessMarketplace() {
    const { profile } = useAuth();
    if (profile?.role !== 'hero' || profile.status !== 'active') return <Redirect href="/taskhero" />;
    return <HeroBusiness />;
}
function HeroBusiness() {
    const [mode, setMode] = useState('Create profile'), [selected, setSelected] = useState(''), [name, setName] = useState(''), [description, setDescription] = useState(''), [details, setDetails] = useState(''), [price, setPrice] = useState(''), [areas, setAreas] = useState(''), [languages, setLanguages] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState('');
    const catalog = useCategories(), providers = useProviders();
    const mine = useLive(useCallback(async () => rows<{
        id: string;
        business_name: string;
        review_status: string;
        review_notes: string | null;
    }>(requireSupabase().from('service_provider_profiles').select('id,business_name,review_status,review_notes').eq('owner_id', await userId()).order('created_at', { ascending: false })), []), ['service_provider_profiles']);
    const submit = async () => { if (busy)
        return; setBusy(true); setError(''); try {
        const identity = await requireSupabase().auth.getUser();
        if (identity.error || !identity.data.user) throw new Error('Sign in again to submit your business.');
        const owner = await requireSupabase().from('profiles').select('role,status').eq('id', identity.data.user.id).single();
        if (owner.error || owner.data?.role !== 'hero' || owner.data.status !== 'active') throw new Error('An active TaskHero account is required.');
        if (!catalog.data?.some(c => c.id === selected))
            throw new Error('Select a category.');
        if (name.trim().length < 3 || name.trim().length > 160)
            throw new Error('Business name must be 3–160 characters.');
        if (description.trim().length < 20 || description.trim().length > 500)
            throw new Error('Short description must be 20–500 characters.');
        const amount = price.trim() ? Number(price) : null;
        if (amount !== null && (!Number.isFinite(amount) || amount < 0 || !Number.isSafeInteger(Math.round(amount * 100))))
            throw new Error('Enter a valid starting price.');
        await rows(requireSupabase().from('service_provider_profiles').insert({ owner_id: identity.data.user.id, category_id: selected, business_name: name.trim(), short_description: description.trim(), details: { description: details.trim() }, starting_price_paise: amount === null ? null : Math.round(amount * 100), service_areas: areas.split(',').map(s => s.trim()).filter(Boolean), languages: languages.split(',').map(s => s.trim()).filter(Boolean), review_status: 'submitted', submitted_at: new Date().toISOString() }).select('id'));
        setName('');
        setDescription('');
        setDetails('');
        setPrice('');
        setAreas('');
        setLanguages('');
        await mine.refresh();
        setMode('My profiles');
    }
    catch (e) {
        setError(e instanceof Error ? e.message : 'Unable to submit profile.');
    }
    finally {
        setBusy(false);
    } };
    const visible = providers.data?.filter(p => !selected || p.category_id === selected) || [];
    return <Screen><Header title="Business profile" subtitle="Local service professionals"/><View style={styles.hero}><View style={styles.heroCopy}><Text style={styles.eyebrow}>TASKRO BUSINESS</Text><Text style={styles.heroTitle}>Find local expertise.</Text><Text style={styles.heroText}>Submit your local service business for review.</Text></View><View style={styles.heroBadge}><Ionicons name="briefcase" size={34} color={colors.green}/></View></View><Segmented items={['Browse', 'Create profile', 'My profiles']} value={mode} onChange={setMode}/>
 {mode !== 'My profiles' && <><LoadState {...catalog} empty={!catalog.data?.length ? 'No categories available.' : undefined} onRetry={catalog.refresh}/><View style={styles.grid}>{mode === 'Browse' && <Pressable style={[styles.category, !selected && styles.categoryActive]} onPress={() => setSelected('')}><Text style={styles.categoryTitle}>All categories</Text></Pressable>}{!catalog.error && catalog.data?.map(item => <Pressable key={item.id} style={[styles.category, selected === item.id && styles.categoryActive]} onPress={() => setSelected(item.id)}><View style={[styles.icon, { backgroundColor: colors.mint }]}><Ionicons name="briefcase-outline" size={22} color={colors.green}/></View><Text style={styles.categoryTitle}>{item.name.en || item.slug}</Text><Text style={styles.categorySub}>{item.description.en}</Text></Pressable>)}</View></>}
 {mode === 'Browse' ? <><LoadState {...providers} empty={!visible.length ? 'No approved providers in this category yet.' : undefined} onRetry={providers.refresh}/>{!providers.error && visible.map(provider => <Card key={provider.id}><Text style={styles.previewTitle}>{provider.business_name}</Text><Body>{provider.short_description}</Body><Body muted>{provider.service_areas.join(', ')}</Body>{provider.starting_price_paise !== null && <Body>From {money(provider.starting_price_paise)}</Body>}{provider.provider_catalog_items.filter(item => item.review_status === 'approved').map(item => <View key={item.id} style={styles.preview}><Text style={styles.categoryTitle}>{item.title} · {money(item.price_paise)}</Text><Body muted>{item.description}</Body></View>)}</Card>)}</> : mode === 'Create profile' ? <><Field label="Business name" value={name} onChangeText={setName} maxLength={160}/><Field label="Short description" value={description} onChangeText={setDescription} multiline maxLength={500}/><Field label="Service details" value={details} onChangeText={setDetails} multiline/><Field label="Starting price in rupees (optional)" value={price} onChangeText={setPrice} keyboardType="decimal-pad"/><Field label="Service areas (comma separated)" value={areas} onChangeText={setAreas}/><Field label="Languages (comma separated)" value={languages} onChangeText={setLanguages}/>{error && <Body>{error}</Body>}<Button label={busy ? 'Submitting…' : 'Submit profile for review'} disabled={busy || catalog.loading || !!catalog.error} onPress={() => { void submit(); }}/><Body muted>Your profile becomes visible after approval.</Body></> : <><LoadState {...mine} empty={!mine.data?.length ? 'No service profiles submitted yet.' : undefined} onRetry={mine.refresh}/>{!mine.error && mine.data?.map(profile => <Card key={profile.id}><Text style={styles.previewTitle}>{profile.business_name}</Text><Body>{statusLabel(profile.review_status)}</Body>{profile.review_notes && <Body muted>{profile.review_notes}</Body>}</Card>)}</>}
 </Screen>;
}
const styles = StyleSheet.create({
    hero: { flexDirection: 'row', gap: 14, backgroundColor: colors.black, borderRadius: radius.lg, padding: 18, overflow: 'hidden', ...shadow },
    heroCopy: { flex: 1 }, eyebrow: { fontFamily: font, color: '#A5B4FC', fontSize: 9, fontWeight: '700', letterSpacing: 0 },
    heroTitle: { fontFamily: font, color: '#fff', fontSize: 25, lineHeight: 29, fontWeight: "700", marginTop: 7, letterSpacing: 0 },
    heroText: { fontFamily: font, color: '#D7E0FF', fontSize: 12, lineHeight: 18, marginTop: 8 },
    heroBadge: { width: 72, height: 72, borderRadius: 24, backgroundColor: '#EEF2FF', alignItems: 'center', justifyContent: 'center', alignSelf: 'center', transform: [{ rotate: '6deg' }] },
    sectionTitle: { fontFamily: font, color: colors.ink, fontSize: 17, fontWeight: "700" },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    category: { width: '48.5%', minHeight: 136, backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderBottomWidth: 1, borderColor: colors.line, padding: 13 },
    categoryActive: { borderColor: colors.green, borderBottomWidth: 1 },
    icon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
    categoryTitle: { fontFamily: font, color: colors.ink, fontSize: 14, fontWeight: "700" },
    categorySub: { fontFamily: font, color: colors.muted, fontSize: 11, lineHeight: 15, marginTop: 4 },
    preview: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, padding: 18, gap: 12, ...shadow },
    previewOverline: { fontFamily: font, color: colors.muted, fontSize: 10, fontWeight: '700', letterSpacing: 0 },
    previewTitle: { fontFamily: font, color: colors.ink, fontSize: 22, fontWeight: "700" },
    previewBody: { fontFamily: font, color: colors.muted, fontSize: 13, lineHeight: 19 },
    previewRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    previewRowText: { fontFamily: font, color: colors.ink, fontSize: 13, fontWeight: '700' },
    selectedRow: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: 14 },
    change: { fontFamily: font, color: colors.accent, fontSize: 12, fontWeight: "700" },
});

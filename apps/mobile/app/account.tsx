import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Button, Card, Field, Header, Screen } from '../src/features/customer/ui';
import { colors } from '../src/features/customer/theme';
import { LocationField } from '../src/features/maps/LocationField';
import type { MapPoint } from '../src/features/maps/types';
import { publicAccountEmail } from '../src/lib/email';
import { requireSupabase } from '../src/lib/supabase';

const sections = { addresses: 'Saved addresses', details: 'Personal details', safety: 'Safety centre', preferences: 'Preferences', payments: 'Payment methods', favourites: 'Favourite TaskHeroes', terms: 'Terms & privacy' };
type Section = keyof typeof sections;
type Profile = { id: string; full_name: string; phone: string | null; preferred_language: string; emergency_contact: Record<string, unknown> };
type Address = { id: string; label: string; address_line1: string; city: string; state: string; postal_code: string | null; latitude: number; longitude: number };
const profileColumns = 'id,full_name,phone,preferred_language,emergency_contact';
const addressColumns = 'id,label,address_line1,city,state,postal_code,latitude,longitude';
const message = (error: unknown) => error && typeof error === 'object' && 'message' in error ? String(error.message) : 'Unable to complete the request. Please try again.';

export default function AccountDetail() {
  const { section: requested } = useLocalSearchParams<{ section?: string }>();
  const section = (requested && Object.prototype.hasOwnProperty.call(sections, requested) ? requested : 'details') as Section;
  const [profile, setProfile] = useState<Profile | null>(null);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [language, setLanguage] = useState('en');
  const [address, setAddress] = useState({ label: '', address_line1: '', city: '', state: '', postal_code: '' });
  const [point, setPoint] = useState<MapPoint>();
  const [locationKey, setLocationKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [reload, setReload] = useState(0);
  const busy = useRef(false);
  const generation = useRef(0);
  const changed = () => { setError(''); setSuccess(''); };

  useEffect(() => {
    let active = true;
    const current = ++generation.current;
    async function load() {
      try {
        const client = requireSupabase();
        const { data: auth, error: authError } = await client.auth.getUser();
        if (authError) throw authError;
        if (!auth.user) throw new Error('Sign in to view your account.');
        const [own, places] = await Promise.all([
          client.from('profiles').select(profileColumns).eq('id', auth.user.id).is('deleted_at', null).single(),
          client.from('addresses').select(addressColumns).eq('user_id', auth.user.id).order('created_at', { ascending: false }),
        ]);
        if (own.error) throw own.error;
        if (places.error) throw places.error;
        if (!active || generation.current !== current) return;
        const data = own.data as Profile;
        setProfile(data); setAddresses(places.data as Address[]); setEmail(publicAccountEmail(auth.user.email) ?? '');
        setName(data.full_name); setLanguage(data.preferred_language);
        setContactName(typeof data.emergency_contact?.name === 'string' ? data.emergency_contact.name : '');
        setContactPhone(typeof data.emergency_contact?.phone === 'string' ? data.emergency_contact.phone : '');
      } catch (failure) { if (active && generation.current === current) setLoadError(message(failure)); }
      finally { if (active && generation.current === current) setLoading(false); }
    }
    void Promise.resolve().then(() => {
      if (!active) return;
      setLoading(true); setLoadError(''); setProfile(null); setAddresses([]); setError(''); setSuccess('');
      void load();
    });
    return () => { active = false; };
  }, [reload]);

  async function save(kind: 'name' | 'contact' | 'language' | 'address') {
    if (!profile || busy.current) return;
    busy.current = true; setSaving(true); changed();
    const current = generation.current;
    try {
      const client = requireSupabase();
      const { data: auth, error: authError } = await client.auth.getUser();
      if (authError) throw authError;
      if (auth.user?.id !== profile.id) throw new Error('Your session changed. Reload your account before saving.');
      if (generation.current !== current) return;
      if (kind === 'address') {
        if (![address.label, address.address_line1, address.city, address.state].every(value => value.trim())) throw new Error('Enter an address label, street address, city and state.');
        if (!point || !Number.isFinite(point.latitude) || !Number.isFinite(point.longitude) || Math.abs(point.latitude) > 90 || Math.abs(point.longitude) > 180) throw new Error('Select a map location with coordinates before saving.');
        const result = await client.from('addresses').insert({ user_id: profile.id, label: address.label.trim(), address_line1: address.address_line1.trim(), city: address.city.trim(), state: address.state.trim(), postal_code: address.postal_code.trim() || null, latitude: point.latitude, longitude: point.longitude }).select(addressColumns).single();
        if (result.error) throw result.error;
        if (generation.current !== current) return;
        setAddresses(previous => [result.data as Address, ...previous]);
        setAddress({ label: '', address_line1: '', city: '', state: '', postal_code: '' }); setPoint(undefined); setLocationKey(value => value + 1); setSuccess('Address saved.');
      } else {
        if (kind === 'name' && (!name.trim() || name.trim().length > 120)) throw new Error('Enter a name between 1 and 120 characters.');
        if (kind === 'contact' && Boolean(contactName.trim()) !== Boolean(contactPhone.trim())) throw new Error('Enter both the emergency contact name and phone, or clear both.');
        if (kind === 'contact' && contactPhone.trim() && !/^\+?[\d\s()-]{7,25}$/.test(contactPhone.trim())) throw new Error('Enter a valid emergency contact phone number.');
        const updates = kind === 'name' ? { full_name: name.trim() } : kind === 'language' ? { preferred_language: language } : { emergency_contact: { ...profile.emergency_contact, name: contactName.trim(), phone: contactPhone.trim() } };
        const result = await client.from('profiles').update(updates).eq('id', profile.id).is('deleted_at', null).select(profileColumns).single();
        if (result.error) throw result.error;
        if (generation.current !== current) return;
        setProfile(result.data as Profile); setSuccess(kind === 'name' ? 'Name saved.' : kind === 'contact' ? 'Emergency contact saved.' : 'Language preference saved.');
      }
    } catch (failure) { if (generation.current === current) setError(message(failure)); }
    finally { busy.current = false; setSaving(false); }
  }

  return <Screen><Header title={sections[section]} /><View style={s.heroIcon}><Ionicons name="person-outline" size={28} color={colors.green} /></View>
    {loading ? <ActivityIndicator accessibilityLabel="Loading account" color={colors.green} /> : loadError ? <><Text accessibilityRole="alert" style={s.error}>{loadError}</Text><Button label="Retry" onPress={() => setReload(value => value + 1)} /></> : profile && <>
      {section === 'details' && <><Card>
        <Field label="Full name" value={name} maxLength={120} editable={!saving} onChangeText={value => { setName(value); changed(); }} />
        <Field label="Email address" value={email} placeholder="Email unavailable" editable={false} hint="Email is used to sign in to your Taskro account." />
      </Card><Button label={saving ? 'Saving…' : 'Save name'} disabled={saving} onPress={() => void save('name')} /></>}
      {section === 'safety' && <><Card>
        <Field label="Emergency contact name" value={contactName} editable={!saving} onChangeText={value => { setContactName(value); changed(); }} />
        <Field label="Emergency contact phone" value={contactPhone} keyboardType="phone-pad" editable={!saving} onChangeText={value => { setContactPhone(value); changed(); }} />
      </Card><Button label={saving ? 'Saving…' : 'Save emergency contact'} disabled={saving} onPress={() => void save('contact')} /><Text style={s.detail}>If someone is in immediate danger, contact local emergency services.</Text></>}
      {section === 'addresses' && <>
        {addresses.length ? addresses.map(item => <Card key={item.id}><Text style={s.title}>{item.label}</Text><Text style={s.detail}>{[item.address_line1, item.city, item.state, item.postal_code].filter(Boolean).join(', ')}</Text><Text style={s.detail}>{item.latitude}, {item.longitude}</Text></Card>) : <Text style={s.detail}>You have no saved addresses.</Text>}
        <Text style={s.title}>Add a new address</Text><View pointerEvents={saving ? 'none' : 'auto'}><LocationField key={locationKey} label="Map location" placeholder="Search for your address" value={point} onChange={value => { setPoint(value); changed(); }} /></View>
        {([{ key: 'label', label: 'Address label' }, { key: 'address_line1', label: 'Street address' }, { key: 'city', label: 'City' }, { key: 'state', label: 'State' }, { key: 'postal_code', label: 'Postal code (optional)' }] as const).map(item => <Field key={item.key} label={item.label} value={address[item.key]} editable={!saving} onChangeText={value => { setAddress(previous => ({ ...previous, [item.key]: value })); changed(); }} />)}
        <Button label={saving ? 'Saving…' : 'Save address'} disabled={saving} onPress={() => void save('address')} />
      </>}
      {section === 'preferences' && <><Card><Text style={s.title}>Preferred language</Text><Text style={s.detail}>Save your account language preference.</Text><View style={s.languages}>
        {[{ code: 'en', label: 'English' }, { code: 'ta', label: 'தமிழ்' }].map(item => <Pressable key={item.code} accessibilityRole="radio" accessibilityState={{ checked: language === item.code, disabled: saving }} disabled={saving} onPress={() => { setLanguage(item.code); changed(); }} style={[s.language, language === item.code && s.selected]}><Text style={{ color: language === item.code ? '#fff' : colors.ink }}>{item.label}</Text></Pressable>)}
      </View>{!['en', 'ta'].includes(language) && <Text style={s.detail}>Current preference: {language}</Text>}</Card><Button label={saving ? 'Saving…' : 'Save language'} disabled={saving} onPress={() => void save('language')} /></>}
      {section === 'payments' && <Card><Text style={s.title}>No saved payment methods</Text><Text style={s.detail}>Cash is the only payment option currently available. Saving UPI IDs, cards and bank accounts is not available.</Text></Card>}
      {section === 'favourites' && <Text style={s.detail}>Saved TaskHeroes are not available yet.</Text>}
      {section === 'terms' && <Card><Text style={s.title}>Account data</Text><Text style={s.detail}>Your profile, emergency contact, preferred language and saved addresses are stored with your account. The full terms and privacy policy are not available in this screen yet.</Text></Card>}
      {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}{!!success && <Text accessibilityLiveRegion="polite" style={s.success}>{success}</Text>}
    </>}
  </Screen>;
}
const s = StyleSheet.create({ heroIcon: { width: 56, height: 56, borderRadius: 18, backgroundColor: colors.mint, alignItems: 'center', justifyContent: 'center' }, title: { color: colors.ink, fontWeight: '700', fontSize: 14 }, detail: { color: colors.muted, fontSize: 12, lineHeight: 18, marginTop: 6 }, languages: { flexDirection: 'row', gap: 9, marginTop: 14 }, language: { flex: 1, minHeight: 44, borderRadius: 12, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' }, selected: { backgroundColor: colors.green, borderColor: colors.green }, error: { color: colors.danger, fontSize: 13, lineHeight: 20 }, success: { color: '#027A48', backgroundColor: '#ECFDF3', borderRadius: 12, padding: 13, fontSize: 13 } });

import { useEffect, useState } from 'react';
import { router, type Href } from 'expo-router';
import * as Location from 'expo-location';
import { Text } from 'react-native';
import { LocationField } from '../../maps/LocationField';
import { MapplsMap, type MapPoint } from '../../maps';
import { account } from '../live';
import { Button, Card, Header, InfoRow, Screen } from '../components/HeroUI';
import { ActionError, Field, ui, useAction } from '../components/LiveUI';
import { useSafeBack } from '../../../lib/useSafeBack';
import { loadWorkBase, saveWorkBase, validCoordinates } from './workBase';

export function WorkLocationScreen() {
  const goBack = useSafeBack('hero');
  const [userId, setUserId] = useState('');
  const [point, setPoint] = useState<MapPoint>();
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [region, setRegion] = useState('');
  const [gps, setGps] = useState<MapPoint>();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saved, setSaved] = useState(false);
  const action = useAction();

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const owner = await account();
        const base = await loadWorkBase(owner.profile.id);
        if (!active) return;
        setUserId(owner.profile.id);
        if (base) {
          setAddress(base.address_line1);
          setCity(base.city);
          setRegion(base.state);
          if (validCoordinates(base)) {
            setPoint({ id: base.id, label: base.address_line1, latitude: base.latitude, longitude: base.longitude, ...(base.googleMapsUrl ? { googleMapsUrl: base.googleMapsUrl } : {}), ...(base.googleMapsEmbedUrl ? { googleMapsEmbedUrl: base.googleMapsEmbedUrl } : {}), kind: 'pickup' });
            setSaved(true);
          } else setLoadError('Your saved work base has invalid coordinates. Choose a new pin and save it.');
        }
      } catch (error) { if (active) setLoadError(error instanceof Error ? error.message : 'Could not load your work base.'); }
      finally { if (active) setLoading(false); }
    })();
    return () => { active = false; };
  }, []);

  const locateGps = () => void action.run(async () => {
    const existing = await Location.getForegroundPermissionsAsync();
    const permission = existing.status === 'granted' ? existing : await Location.requestForegroundPermissionsAsync();
    if (permission.status !== 'granted') throw new Error('Allow foreground location access to show your current GPS position.');
    const location = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
    const coords = location.coords;
    if (!validCoordinates(coords)) throw new Error('Your GPS returned invalid coordinates. Try again.');
    setGps({ id: 'current-gps', label: 'Current GPS', latitude: coords.latitude, longitude: coords.longitude, kind: 'hero' });
  });

  const save = () => void action.run(async () => {
    if (!userId || !point || !validCoordinates(point)) throw new Error('Choose a valid work-base pin.');
    const base = await saveWorkBase(userId, { address_line1: address, city, state: region, latitude: point.latitude, longitude: point.longitude, ...(point.googleMapsUrl ? { googleMapsUrl: point.googleMapsUrl } : {}), ...(point.googleMapsEmbedUrl ? { googleMapsEmbedUrl: point.googleMapsEmbedUrl } : {}) });
    setPoint({ id: base.id, label: base.address_line1, latitude: base.latitude, longitude: base.longitude, ...(base.googleMapsUrl ? { googleMapsUrl: base.googleMapsUrl } : {}), ...(base.googleMapsEmbedUrl ? { googleMapsEmbedUrl: base.googleMapsEmbedUrl } : {}), kind: 'pickup' });
    setSaved(true);
  });

  return <Screen>
    <Header title="Work location" eyebrow="TaskHero" onBack={goBack} />
    <Text style={ui.copy}>Choose the base used to browse tasks within your service radius. Claiming a task still requires your current GPS location.</Text>
    {loading ? <Text style={ui.copy}>Loading your work location…</Text> : null}
    {loadError ? <Text accessibilityRole="alert" style={ui.error}>{loadError}</Text> : null}
    {!loading && userId ? <Card>
      <LocationField label="Work-base pin" placeholder="Search an area or use GPS" value={point} onChange={next => { setPoint(next); setSaved(false); }} />
      <Field value={address} onChange={value => { setAddress(value); setSaved(false); }} placeholder="Street address or landmark" />
      <Field value={city} onChange={value => { setCity(value); setSaved(false); }} placeholder="City" />
      <Field value={region} onChange={value => { setRegion(value); setSaved(false); }} placeholder="State" />
      {point && validCoordinates(point) ? <>
        {gps ? <MapplsMap points={[{ ...point, kind: 'pickup' }, gps]} height={240} /> : null}
        <InfoRow label="Selected pin" value={point.label} />
      </> : null}
      {gps ? <InfoRow label="Current GPS" value="Shown on map" /> : null}
      <Button variant="secondary" label="Show current GPS" disabled={action.busy} onPress={locateGps} />
      <ActionError error={action.error} />
      {saved ? <Text style={ui.copy}>Work base saved to your account.</Text> : null}
      <Button label={action.busy ? 'Saving…' : 'Save work base'} disabled={action.busy || !point || !validCoordinates(point)} onPress={save} />
      {saved ? <Button variant="secondary" label="Browse from this base" onPress={() => router.push('/hero/nearby' as Href)} /> : null}
    </Card> : null}
  </Screen>;
}

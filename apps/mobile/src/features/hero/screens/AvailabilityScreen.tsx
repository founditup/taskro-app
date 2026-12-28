import { useState } from 'react';
import { Text, View } from 'react-native';
import type { LiveProps } from './LiveTasks';
import { go } from './LiveTasks';
import { Button, Card, Header, InfoRow, Pill, Screen } from '../components/HeroUI';
import { ActionError, Field, LoadState, Notice, ui, useAction, useLive } from '../components/LiveUI';
import { account, setAvailability, updateHeroProfile, type Worker } from '../live';

function Preferences({ hero, reload }: { hero: Worker; reload: () => Promise<void> }) {
  const [radius, setRadius] = useState(String(hero.service_radius_m / 1000));
  const [maximum, setMaximum] = useState(hero.max_task_distance_m === null ? '' : String(hero.max_task_distance_m / 1000));
  const action = useAction();
  const radiusKm = Number(radius);
  const maximumKm = maximum.trim() ? Number(maximum) : null;
  const valid = /^\d+$/.test(radius) && radiusKm >= 1 && radiusKm <= 100 && (maximumKm === null || (/^\d+$/.test(maximum) && maximumKm >= 1 && maximumKm <= 250));
  const changed = radiusKm * 1000 !== hero.service_radius_m || (maximumKm === null ? null : maximumKm * 1000) !== hero.max_task_distance_m;
  return <Card><View style={ui.stack}>
    <Text style={ui.title}>Work distances</Text>
    <Text style={ui.copy}>The service radius limits how far the first stop can be from your location. The optional route limit covers travel between stops. Enter whole kilometres.</Text>
    <Field value={radius} onChange={setRadius} placeholder="Service radius in km (1–100)" numeric maxLength={3} />
    <Field value={maximum} onChange={setMaximum} placeholder="Maximum route distance in km (optional, 1–250)" numeric maxLength={3} />
    {!valid && <Text style={ui.error}>Enter a radius from 1–100 km and an optional route limit from 1–250 km.</Text>}
    <ActionError error={action.error} />
    <Button disabled={action.busy || !valid || !changed} label={action.busy ? 'Saving preferences…' : 'Save work distances'} onPress={() => void action.run(async () => { await updateHeroProfile({ service_radius_m: radiusKm * 1000, max_task_distance_m: maximumKm === null ? null : maximumKm * 1000 }); await reload(); })} />
  </View></Card>;
}

export function AvailabilityScreen({ onBack }: LiveProps) {
  const state = useLive(account, { pollMs: 15000 });
  const action = useAction();
  const owner = state.data;
  const approved = owner?.hero.kyc_status === 'approved';
  const active = owner?.profile.status === 'active';
  return <Screen>
    <Header title="Availability" eyebrow="TaskHero operations" onBack={onBack} />
    <LoadState loading={state.loading && !owner} error={state.error} reload={state.reload} />
    <ActionError error={action.error} />
    {owner && <>
      <Card><View style={ui.stack}>
        <Pill label={owner.hero.is_online ? 'Online' : 'Offline'} tone={owner.hero.is_online ? 'green' : 'neutral'} />
        <Text style={ui.title}>{owner.hero.is_online ? 'You are available for tasks' : 'You are offline'}</Text>
        <InfoRow label="Account" value={owner.profile.status.replaceAll('_', ' ')} />
        <InfoRow label="Identity review" value={owner.hero.kyc_status.replaceAll('_', ' ')} />
        <InfoRow label="Service radius" value={`${owner.hero.service_radius_m / 1000} km`} />
        <InfoRow label="Route limit" value={owner.hero.max_task_distance_m === null ? 'No limit set' : `${owner.hero.max_task_distance_m / 1000} km`} />
        <Button disabled={action.busy || !active} label={action.busy ? 'Saving availability…' : owner.hero.is_online ? 'Go offline' : 'Go online'} onPress={() => void action.run(async () => { await setAvailability(!owner.hero.is_online); await state.reload(true); })} />
        {!active && <Text style={ui.error}>Your account must be active to change availability.</Text>}
      </View></Card>
      {!approved && <Notice title="Optional identity verification">You can go online and accept work without submitting Aadhaar or PAN. If you choose to verify, an admin will review your document before a verified badge appears.</Notice>}
      <Preferences key={`${owner.hero.service_radius_m}-${owner.hero.max_task_distance_m}`} hero={owner.hero} reload={() => state.reload(true)} />
      <Button variant="secondary" label="Browse nearby requests" onPress={() => go('nearby')} />
      <Button variant="ghost" label={state.refreshing ? 'Refreshing…' : 'Refresh availability'} onPress={() => void state.reload(true)} />
    </>}
  </Screen>;
}

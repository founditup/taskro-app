import { useCallback } from 'react';
import * as Location from 'expo-location';
import { Text, View } from 'react-native';
import type { LiveProps } from './LiveTasks';
import { go } from './LiveTasks';
import { TaskRequirements } from './TaskRequirements';
import { taskDuration } from './taskPresentation';
import { Button, Card, Header, InfoRow, Pill, Screen, SectionTitle, money } from '../components/HeroUI';
import { ActionError, LoadState, Notice, ui, useAction, useLive } from '../components/LiveUI';
import { account, activeStatuses, assignedTasks, availableTasks, claim, claimability, coordinatesForTask, distanceKm, nextStatus, transition, type Task } from '../live';
import { NotificationList } from '../ops/NotificationList';

type NearbyItem = { task: Task; distance?: number };

async function positionForNearby() {
  const existing = await Location.getForegroundPermissionsAsync();
  const permission = existing.status === 'granted' ? existing : await Location.requestForegroundPermissionsAsync();
  if (permission.status !== 'granted') throw new Error('Allow location access to find requests within your work distances.');
  try { return (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced })).coords; }
  catch { throw new Error('Your current location is unavailable. Check location services and refresh requests.'); }
}

function RequestCard({ item, busy, onClaim }: { item: NearbyItem; busy: boolean; onClaim: (task: Task) => void }) {
  const { task, distance } = item;
  const reason = claimability(task);
  return <Card><View style={ui.stack}>
    <View style={ui.row}><Pill label={task.categories?.name?.en ?? 'Request'} tone="green" /><Text style={ui.copy}>{task.task_number}</Text></View>
    <Text style={ui.title}>{task.title}</Text>
    <Text style={ui.copy}>{task.description}</Text>
    <TaskRequirements task={task} compact />
    {distance !== undefined && <InfoRow label="First stop" value={`${distance.toFixed(1)} km away · straight line`} />}
    <InfoRow label="Posted" value={new Date(task.created_at).toLocaleString('en-IN')} />
    {task.estimated_duration_minutes ? <InfoRow label="Estimated time" value={taskDuration(task.estimated_duration_minutes)} /> : null}
    {task.customer_budget_paise !== null && <InfoRow label={task.booking_mode === 'quote' ? 'Customer budget' : 'Customer cash offer'} value={money(Number(task.customer_budget_paise) / 100)} />}
    <Button variant="secondary" label="View details" onPress={() => go('task', task.id)} />
    {task.booking_mode === 'quote' ? <Button disabled={busy || !!reason} label="Submit a bid" onPress={() => go('quote', task.id)} /> : <Button disabled={busy || !!reason} label={busy ? 'Checking request…' : 'Claim request'} onPress={() => onClaim(task)} />}
    {reason ? <Text style={ui.copy}>{reason}</Text> : <Text style={ui.copy}>The server confirms availability and distance before assigning this request.</Text>}
  </View></Card>;
}

export function NearbyTasksScreen({ onBack }: LiveProps) {
  const load = useCallback(async () => {
    const owner = await account();
    const assigned = await assignedTasks();
    const eligible = owner.profile.status === 'active';
    if (!eligible) return { ...owner, assigned, nearby: [] as NearbyItem[], locationError: '', eligible, missingCoordinates: 0 };
    const available = await availableTasks();
    let position: Location.LocationObjectCoords | null = null;
    try { position = await positionForNearby(); } catch { /* Browsing remains available without GPS. */ }
    const nearby: NearbyItem[] = available.map(task => {
      const first = [...coordinatesForTask(task)].sort((a, b) => a.sequence_no - b.sequence_no)[0];
      return { task, ...(position && first ? { distance: distanceKm(position, first) } : {}) };
    });
    return { ...owner, assigned, nearby, locationError: '', eligible, missingCoordinates: 0 };
  }, []);
  const state = useLive(load, { pollMs: 10000, events: true });
  const action = useAction();
  const active = state.data?.assigned.filter(task => activeStatuses.includes(task.status)) ?? [];
  return <Screen>
    <Header eyebrow="Live requests" title="Task inbox" onBack={onBack} />
    <LoadState loading={state.loading && !state.data} error={state.error} reload={state.reload} />
    <ActionError error={action.error} />
    {state.data && <>
      <SectionTitle title={`Assigned · ${active.length}`} action={state.refreshing ? 'Refreshing…' : 'Refresh'} onAction={() => void state.reload(true)} />
      {active.length ? active.map(task => <Card key={task.id}><View style={ui.stack}><Pill label={task.status.replaceAll('_', ' ')} tone="blue" /><Text style={ui.title}>{task.title}</Text><Text style={ui.copy}>{task.task_number}</Text><Button variant="secondary" label="Open assignment" onPress={() => go('task', task.id)} />{nextStatus[task.status] && <Button disabled={action.busy} label={action.busy ? 'Updating task…' : nextStatus[task.status]!.label} onPress={() => void action.run(async () => { try { await transition(task, nextStatus[task.status]!.to); } finally { await state.reload(true); } })} />}</View></Card>) : <Notice title="No active assignments">Your current assignments will appear here after a request is claimed or assigned.</Notice>}
      <SectionTitle title={`Available · ${state.data.nearby.length}`} action={state.refreshing ? 'Refreshing…' : 'Refresh'} onAction={() => void state.reload(true)} />
      {!state.data.eligible ? <><Notice title="Requests unavailable">An active account is required to browse approved requests. Go online before claiming work.</Notice><Button label="Manage availability" onPress={() => go('availability')} /></>
        : state.data.locationError ? <><Notice title="Location needed">{state.data.locationError}</Notice><Button label="Try location again" onPress={() => void state.reload(true)} /></>
        : <><Text style={ui.copy}>Approved requests are shared with all active TaskHeroes. Go online and allow GPS to claim a task.</Text>
          {state.data.missingCoordinates > 0 && <Notice title="Some requests need locations">{`${state.data.missingCoordinates} open request${state.data.missingCoordinates === 1 ? '' : 's'} could not be checked because stop coordinates are unavailable.`}</Notice>}
          {state.data.nearby.length ? state.data.nearby.map(item => <RequestCard key={item.task.id} item={item} busy={action.busy} onClaim={task => void action.run(async () => { try { await claim(task, await positionForNearby()); await state.reload(true); go('task', task.id); } catch (error) { await state.reload(true); throw error; } })} />) : <Notice title="No available requests">Approved tasks will appear here automatically.</Notice>}
        </>}
      <NotificationList userId={state.data.profile.id} onTask={id => go('task', id)} />
    </>}
  </Screen>;
}

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { router, type Href } from 'expo-router';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { heroFont } from '../theme';
import * as Location from 'expo-location';
import { MapplsMap, googlePointMetadata, fetchDrivingRoute, type MapPoint, type RouteSummary } from '../../maps';
import { externalDirectionsUrl } from '../../maps/directions';
import { requireSupabase } from '../../../lib/supabase';
import { HomeContentCard, useHomeContent } from '../../content/HomeContent';
import { Button, Card, Header, InfoRow, Metric, Pill, Screen, SectionTitle, money } from '../components/HeroUI';
import { ActionError, Field, LoadState, Notice, ui, useAction, useLive } from '../components/LiveUI';
import { account, activeStatuses, assignedTasks, availableTasks, claim, claimability, coordinatesForTask, customerPaymentStatus, distanceKm, nextStatus, setAvailability, taskById, transition, updateHeroProfile, withinWorkDistance, type Task, type Worker } from '../live';
import { NotificationList } from '../ops/NotificationList';
import { TaskMediaCard } from '../../customer/TaskMediaCard';
import { TaskRequirements } from './TaskRequirements';
import { HeroCompletionCode } from './HeroCompletionCode';
import { HeroWorkNotes } from '../work-notes/HeroWorkNotes';
import { canEditWorkNotes } from '../work-notes/model';
import { loadWorkBase, validCoordinates, type WorkBase } from '../location/workBase';

export type LiveProps = { onBack?: (() => void) | undefined; taskId?: string | undefined };
export function go(screen: string, taskId?: string) {
  const path = `/hero/${encodeURIComponent(screen)}${taskId ? `?taskId=${encodeURIComponent(taskId)}` : ''}`;
  router.push(path as Href);
}
async function currentPosition() {
  const existing = await Location.getForegroundPermissionsAsync();
  const permission = existing.status === 'granted' ? existing : await Location.requestForegroundPermissionsAsync();
  if (permission.status !== 'granted') throw new Error('Allow location access to check task distance against your work preferences.');
  return (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced })).coords;
}
export function TaskSummary({ task, distance, onNavigate = go }: { task: Task; distance?: number | undefined; onNavigate?:(screen:string,id?:string)=>void }) {
  const manual = Boolean(task.pricing_status && task.pricing_status !== 'legacy');
  const approved = task.pricing_status === 'accepted';
  const reviewing = manual && task.status === 'draft';
  const priceLabel = approved ? 'Agreed task price' : reviewing || task.booking_mode === 'quote' ? 'Customer budget' : 'Customer cash offer';
  return <Card><View style={ui.stack}>
    <Pill label={task.categories?.name.en ?? 'Task'} tone="green" />
    <Text style={ui.title}>{task.title}</Text>
    <Text style={ui.copy}>{task.description}</Text>
    {[...task.task_stops].sort((a,b)=>a.sequence_no-b.sequence_no).map((stop,index)=><InfoRow key={stop.id} label={task.task_stops.length===1 ? 'Task location' : index===0 ? 'Pickup' : index===task.task_stops.length-1 ? 'Drop-off' : 'Stop '+(index+1)} value={typeof stop.address_snapshot?.label==='string' ? stop.address_snapshot.label : 'View location on map'}/>)}
    <TaskRequirements task={task} compact />
    <InfoRow label="Status" value={reviewing ? 'Price review' : task.status.replaceAll('_', ' ')} />
    {task.assigned_hero_id && <InfoRow label="Customer payment" value={customerPaymentStatus(task)} />}
    {distance !== undefined && <InfoRow label="First stop" value={`${distance.toFixed(1)} km away`} />}
    {task.customer_budget_paise != null && <InfoRow label={priceLabel} value={money(Number(task.customer_budget_paise) / 100)} />}
    {!manual && task.customer_budget_paise != null && <Text style={ui.copy}>{task.booking_mode === 'quote' ? 'Submit your own price for the customer to review.' : 'Platform fees and your final payout are confirmed separately.'}</Text>}
    <Button label="View task" onPress={() => onNavigate('task', task.id)} />
    {task.booking_mode === 'quote' && !task.assigned_hero_id && ['requested', 'finding_hero'].includes(task.status) && <Button variant="secondary" label="Submit a bid" onPress={() => onNavigate('quote', task.id)} />}
  </View></Card>;
}
function validStopPoint(stop: { latitude: number; longitude: number }) {
  const latitude = Number(stop.latitude), longitude = Number(stop.longitude);
  return stop.latitude != null && stop.longitude != null && Number.isFinite(latitude) && Math.abs(latitude) <= 90 && Number.isFinite(longitude) && Math.abs(longitude) <= 180;
}
function TaskRoute({ task }: { task: Task }) {
  const stops = [...task.task_stops].filter(validStopPoint).sort((a, b) => a.sequence_no - b.sequence_no);
  const [position, setPosition] = useState<{ latitude: number; longitude: number } | null>(null);
  const [locationError, setLocationError] = useState('');
  const [routeResult, setRouteResult] = useState<{ key: string; value: RouteSummary | null } | null>(null);
  const action = useAction();
  const stopKey = stops.map(stop => `${stop.id}:${stop.latitude},${stop.longitude}`).join('|');
  useEffect(() => {
    let active = true;
    let watcher: Location.LocationSubscription | undefined;
    void (async () => {
      try {
        const permission = await Location.requestForegroundPermissionsAsync();
        if (permission.status !== 'granted') throw new Error('Allow location access to show the route from your current position.');
        const initial = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
        if (!active) return;
        setPosition(initial.coords);
        watcher = await Location.watchPositionAsync({ accuracy: Location.Accuracy.High, timeInterval: 30000, distanceInterval: 50 }, update => { if (active) setPosition(update.coords); });
        if (!active) watcher.remove();
      } catch (error) { if (active) setLocationError(error instanceof Error ? error.message : 'Current location unavailable.'); }
    })();
    return () => { active = false; watcher?.remove(); };
  }, [task.id]);
  const points: MapPoint[] = [
    ...(position ? [{ id: 'hero-current', latitude: position.latitude, longitude: position.longitude, label: 'Your current location', kind: 'hero' as const }] : []),
    ...stops.map(stop => ({ id: stop.id, latitude: Number(stop.latitude), longitude: Number(stop.longitude), label: `Stop ${stop.sequence_no + 1}`, ...googlePointMetadata(stop.address_snapshot), kind: (stop.kind === 'dropoff' ? 'dropoff' : 'pickup') as 'dropoff' | 'pickup' })),
  ];
  const routeKey = `${stopKey}|${position?.latitude ?? ''},${position?.longitude ?? ''}`;
  const route = routeResult?.key === routeKey ? routeResult.value : null;
  const routeLoading = !!position && !!stops.length && routeResult?.key !== routeKey;
  useEffect(() => {
    let active = true;
    if (!position || !stops.length) return;
    void fetchDrivingRoute(points).then(result => { if (active) setRouteResult({ key: routeKey, value: result }); }).catch(() => { if (active) setRouteResult({ key: routeKey, value: null }); });
    return () => { active = false; };
  // The route is recalculated when the GPS fix or saved stop coordinates change.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeKey]);
  const openMaps = (destinations: typeof stops) => void action.run(async () => {
    const url = position ? externalDirectionsUrl([position, ...destinations]) : externalDirectionsUrl(destinations, true);
    await Linking.openURL(url);
  });
  return <><SectionTitle title="Route from your location" />{stops.length ? <Card><Text style={ui.copy}>View the saved task stops and your current position on the map. Open Google Maps for turn-by-turn directions.</Text><MapplsMap points={points} route={route?.coordinates} height={280} />{position ? <InfoRow label="Your GPS" value="Shown on map" /> : <Text style={ui.copy}>{locationError || 'Finding your current location…'}</Text>}{route ? <InfoRow label="Driving route" value={`${route.distanceKm} km · about ${route.durationMin} min`} /> : <Text style={ui.copy}>{routeLoading ? 'Loading road route…' : 'Open Google Maps for road directions and travel times.'}</Text>}<Button disabled={action.busy} label="Open turn-by-turn directions" onPress={() => openMaps(stops)} /><ActionError error={action.error} /></Card> : <Notice title="No stop coordinates">This task has no valid stop pins yet. Refresh or contact support.</Notice>}</>;
}
export function LiveHome({ onBack }: LiveProps) {
  const load = useCallback(async () => ({ ...await account(), tasks: await assignedTasks() }), []);
  const state = useLive(load, { pollMs: 15000, events: true }); const action = useAction();
  const content = useHomeContent('hero');
  const requests = useLive(useCallback(() => availableTasks(), []), { pollMs: 10000, events: true });
  return <HeroHomeView data={state.loading?null:state.data} content={content} busy={action.busy} error={action.error} loadState={<LoadState {...state}/>} onBack={onBack}
    onToggleAvailability={()=>void action.run(async()=>{await setAvailability(!state.data!.hero.is_online);await state.reload();})}
    navigate={go} requests={<><SectionTitle title="Find your next task" action="View all" onAction={()=>go('nearby')}/><LoadState loading={requests.loading&&!requests.data} error={requests.error} reload={requests.reload}/>{requests.data?.filter(task=>!task.assigned_hero_id).slice(0,5).map(task=><TaskSummary key={task.id} task={task}/>)}{requests.data?.length===0&&<Notice title="No approved requests yet">New approved requests will appear here automatically.</Notice>}</>} notifications={state.data?<NotificationList limit={2} userId={state.data.profile.id} onTask={id=>go('task',id)} onCall={id=>router.push((`/call?callId=${encodeURIComponent(id)}`) as Href)}/>:null}/>;
}
export function HeroHomeView({data,content,busy=false,error='',loadState,onBack,onToggleAvailability,navigate,notifications,requests}:{
 data:(Awaited<ReturnType<typeof account>>&{tasks:Task[]})|null;content:ReturnType<typeof useHomeContent>;busy?:boolean;error?:string;loadState?:ReactNode;onBack?:(()=>void)|undefined;onToggleAvailability:()=>void;navigate:(screen:string,id?:string)=>void;notifications?:ReactNode;requests?:ReactNode;
}) {
  const ready = !!data && data.profile.status === 'active';
  return <Screen><Header eyebrow={data?.profile.full_name ?? "TASKHERO"} title="Your workspace" onBack={onBack} />{loadState}<ActionError error={error} />{data && true && <>
    {content.hero ? <HomeContentCard placement={content.hero} onNavigate={href=>navigate((typeof href==="string"?href:href.pathname).split("/").pop()||"nearby")}/> : <Card style={editorial.welcome}><View style={ui.stack}><View style={editorial.welcomeIcon}><Ionicons name="briefcase-outline" size={26} color="#171C17" /></View><Text style={editorial.headline}>Find your next task.</Text><Text style={editorial.welcomeCopy}>Browse requests near your work location and choose the work that suits you.</Text><Button label="Open order inbox" onPress={() => navigate('nearby')}/></View></Card>}
    <Card><View style={ui.stack}><Pill label={data.hero.is_online ? 'Online' : 'Offline'} tone={data.hero.is_online ? 'green' : 'neutral'} /><Text style={ui.title}>{ready ? data.hero.is_online ? 'You are ready for requests' : 'Ready when you are' : 'Account unavailable'}</Text><Text style={ui.copy}>{!ready ? 'Your account must be active before you can accept requests.' : data.hero.is_online ? 'Open the inbox for customer requests within your work distance. New orders appear automatically.' : 'Go online to make nearby orders available.'}</Text>{ready && <><Button disabled={busy} label={busy ? 'Saving…' : data.hero.is_online ? 'Go offline' : 'Go online'} onPress={onToggleAvailability} /><Button variant="secondary" label="View nearby orders" onPress={() => navigate('nearby')}/></>}</View></Card>
    {requests}
    <SectionTitle title="Your progress" action="View insights" onAction={() => navigate('analytics')} />
    <Card><View style={ui.row}><Metric label="Completed tasks" value={String(data.hero.completed_tasks)} /><Metric label="Rating" value={data.hero.rating_count ? String(data.hero.rating_average) : 'Unrated'} /></View></Card>
    <SectionTitle title="Your active orders" action="Order inbox" onAction={() => navigate('nearby')}/>{data.tasks.filter(t => activeStatuses.includes(t.status)).map(t => <TaskSummary key={t.id} task={t} onNavigate={navigate} />)}{!data.tasks.some(t => activeStatuses.includes(t.status)) && <Notice title="No orders assigned yet">{ready ? 'Open the order inbox to find an available customer request.' : 'Activate your account to see nearby requests.'}</Notice>}
    {notifications}
    {content.promotions.length ? <><SectionTitle title="For TaskHeroes"/>{content.promotions.map(placement => <HomeContentCard key={placement.id} placement={placement} onNavigate={href=>navigate((typeof href==="string"?href:href.pathname).split("/").pop()||"nearby")}/>)}</> : null}
    <SectionTitle title="Your Taskro" />
    <Card style={{padding:0}}>{[
      {screen:'work-location',title:'Work location',detail:'Your base and service area',icon:'location-outline'},
      {screen:'availability',title:'Availability',detail:'Hours, distance and work preferences',icon:'time-outline'},
      {screen:'profile',title:'Your profile',detail:'Personal details and business information',icon:'person-outline'},
      {screen:'earnings',title:'Your earnings',detail:'Recorded activity and payouts',icon:'cash-outline'},
      {screen:'wallet',title:'Wallet',detail:'Your balance and transaction history',icon:'wallet-outline'},
      {screen:'analytics',title:'Your insights',detail:'Task activity and progress',icon:'stats-chart-outline'},
      {screen:'chat',title:'Messages',detail:'Your customer conversations',icon:'chatbubbles-outline'},
      {screen:'notifications',title:'Notifications',detail:'Task updates and account activity',icon:'notifications-outline'},
      {screen:'incentives',title:'Incentives',detail:'Published programmes and support',icon:'gift-outline'},
      {screen:'kyc',title:'Identity verification',detail:'Optional documents and review status',icon:'shield-checkmark-outline'},
      {screen:'support',title:'Help & support',detail:'Get help with your account or a task',icon:'help-circle-outline'},
      {screen:'legal',title:'Terms & privacy',detail:'Your TaskHero agreement',icon:'document-text-outline'},
    ].map((item,index)=><Pressable key={item.screen} accessibilityRole="button" onPress={()=>navigate(item.screen)} style={{flexDirection:'row',alignItems:'center',gap:12,padding:16,borderTopWidth:index?1:0,borderColor:'#E7E8E2'}}><View style={{width:38,height:38,borderRadius:12,backgroundColor:'#F1F7DF',alignItems:'center',justifyContent:'center'}}><Ionicons name={item.icon as keyof typeof Ionicons.glyphMap} size={20} color="#306D38"/></View><View style={{flex:1}}><Text style={{fontFamily:'Manrope-Bold',fontSize:14,color:'#101408'}}>{item.title}</Text><Text style={{fontFamily:heroFont,fontSize:11,color:'#73756D',marginTop:4}}>{item.detail}</Text></View><Ionicons name="chevron-forward" size={16} color="#73756D"/></Pressable>)}</Card>

  </>}</Screen>;
}
export function LiveAvailability({ onBack }: LiveProps) {
  const state = useLive(account, { pollMs: 15000 }); const action = useAction();
  return <Screen><Header title="Availability" onBack={onBack} /><LoadState {...state} /><ActionError error={action.error} />{state.data && !state.loading && <><Card><InfoRow label="Status" value={state.data.hero.is_online ? 'Online' : 'Offline'} /><InfoRow label="Service radius" value={`${state.data.hero.service_radius_m / 1000} km`} /><InfoRow label="Maximum task distance" value={state.data.hero.max_task_distance_m ? `${state.data.hero.max_task_distance_m / 1000} km` : 'Not set'} /><Button disabled={action.busy || state.data.profile.status !== 'active'} label={action.busy ? 'Saving…' : state.data.hero.is_online ? 'Go offline' : 'Go online'} onPress={() => void action.run(async () => { await setAvailability(!state.data!.hero.is_online); await state.reload(); })} />{state.data.hero.kyc_status !== 'approved' && <Button variant="secondary" label="Verify identity (optional)" onPress={() => go('kyc')}/>}</Card><WorkPreferences key={`${state.data.hero.service_radius_m}-${state.data.hero.max_task_distance_m}`} hero={state.data.hero} reload={state.reload} /><Notice title="Task eligibility">An active account, online availability and a valid location are needed for nearby work. Aadhaar/PAN verification is optional.</Notice></>}</Screen>;
}
function WorkPreferences({ hero, reload }: { hero: Worker; reload: () => Promise<void> }) {
  const [radius, setRadius] = useState(String(hero.service_radius_m / 1000));
  const [maximum, setMaximum] = useState(hero.max_task_distance_m ? String(hero.max_task_distance_m / 1000) : '');
  const action = useAction();
  const radiusKm = Number(radius);
  const maximumKm = maximum.trim() ? Number(maximum) : null;
  const valid = /^\d+$/.test(radius) && radiusKm >= 1 && radiusKm <= 100 && (maximumKm === null || (/^\d+$/.test(maximum) && maximumKm >= 1 && maximumKm <= 250));
  const changed = radiusKm * 1000 !== hero.service_radius_m || (maximumKm === null ? null : maximumKm * 1000) !== hero.max_task_distance_m;
  return <Card><Text style={ui.title}>Work preferences</Text><Text style={ui.copy}>The service radius filters browsing from your saved work base, or current GPS if no base is saved. The server checks your actual GPS when you claim. Use whole kilometres.</Text><Field value={radius} onChange={setRadius} placeholder="Service radius in km (1–100)" numeric maxLength={3} /><Field value={maximum} onChange={setMaximum} placeholder="Maximum route distance in km (optional, 1–250)" numeric maxLength={3} /><ActionError error={action.error} /><Button disabled={action.busy || !valid || !changed} label={action.busy ? 'Saving…' : 'Save work preferences'} onPress={() => void action.run(async () => { await updateHeroProfile({ service_radius_m: radiusKm * 1000, max_task_distance_m: maximumKm === null ? null : maximumKm * 1000 }); await reload(); })} /></Card>;
}
export function LiveNearby({ onBack }: LiveProps) {
  const load = useCallback(async () => {
    const owner = await account();
    const eligible = owner.hero.is_online && owner.profile.status === 'active';
    if (!eligible) return { ...owner, tasks: [] as { task: Task; distance: number }[], eligible, base: null as WorkBase | null, gps: null as { latitude: number; longitude: number } | null, locationError: '', missingCoordinates: 0 };
    const savedBase = await loadWorkBase(owner.profile.id);
    const base = validCoordinates(savedBase) ? savedBase : null;
    let gps: { latitude: number; longitude: number } | null = null;
    let locationError = '';
    try {
      const position = await currentPosition();
      if (!validCoordinates(position)) throw new Error('Your GPS returned invalid coordinates.');
      gps = { latitude: position.latitude, longitude: position.longitude };
    } catch (error) { locationError = error instanceof Error ? error.message : 'Current GPS is unavailable.'; }
    const origin = base ?? gps;
    if (!origin) return { ...owner, tasks: [] as { task: Task; distance: number }[], eligible, base, gps, locationError, missingCoordinates: 0 };
    const tasks = await availableTasks();
    let missingCoordinates = 0;
    const nearby = tasks.flatMap<{ task: Task; distance: number }>(task => {
      const stops = [...coordinatesForTask(task)].sort((a, b) => a.sequence_no - b.sequence_no);
      const first = stops[0];
      if (!first) { missingCoordinates++; return []; }
      const distance = distanceKm(origin, first);
      if (!Number.isFinite(distance) || !withinWorkDistance(task, origin, owner.hero)) return [];
      return [{ task, distance }];
    }).sort((a, b) => a.distance - b.distance);
    return { ...owner, tasks: nearby, eligible, base, gps, locationError, missingCoordinates };
  }, []);
  const state = useLive(load, { pollMs: 30000 });
  const data = state.data;
  const pins: MapPoint[] = data ? [
    ...(data.base ? [{ id: data.base.id, label: 'Saved work base', latitude: data.base.latitude, longitude: data.base.longitude, kind: 'pickup' as const }] : []),
    ...(data.gps ? [{ id: 'current-gps', label: 'Current GPS', ...data.gps, kind: 'hero' as const }] : []),
  ] : [];
  return <Screen><Header title="Available tasks" eyebrow="Live requests" onBack={onBack} /><LoadState {...state} />{data && !state.loading && <>{!data.eligible ? <><Notice title="Availability required">Go online with an active account to browse available requests. Identity verification is optional.</Notice><Button label="Availability" onPress={() => go('availability')} /></> : <><Card><Text style={ui.title}>Browse location</Text><Text style={ui.copy}>{data.base ? `Using ${data.base.address_line1}, ${data.base.city} as your work base.` : 'Using your current GPS location until you save a work base.'}</Text>{pins.length ? <MapplsMap points={pins} height={220} /> : null}{data.base ? <InfoRow label="Work-base pin" value={`${data.base.latitude.toFixed(5)}, ${data.base.longitude.toFixed(5)}`} /> : null}{data.gps ? <InfoRow label="Current GPS" value={`${data.gps.latitude.toFixed(5)}, ${data.gps.longitude.toFixed(5)}`} /> : <Text style={ui.copy}>{data.locationError}</Text>}<Button variant="secondary" label={data.base ? 'Change work base' : 'Set work base'} onPress={() => go('work-location')} /></Card>{data.base && !data.gps ? <Notice title="GPS needed to claim">You can browse from your saved base. Enable current GPS before claiming a request.</Notice> : null}{!data.base && !data.gps ? <Notice title="Location needed">{data.locationError || 'Allow location access to browse nearby requests.'}</Notice> : <><Text style={ui.copy}>Requests are filtered from your {data.base ? 'work base' : 'current GPS'} using your saved distances. Distances are straight-line estimates; up to 200 recent requests are checked. Claiming uses fresh GPS and server-side checks.</Text>{data.missingCoordinates > 0 ? <Notice title="Task coordinates unavailable">{`${data.missingCoordinates} open request${data.missingCoordinates === 1 ? '' : 's'} could not be checked because stop coordinates are unavailable.`}</Notice> : null}{data.tasks.length ? data.tasks.map(({ task, distance }) => <TaskSummary key={task.id} task={task} distance={distance} />) : <Notice title="No available requests">No requests were found within your work preferences. Check again later.</Notice>}</>}</>}<Button label="Refresh requests" variant="secondary" onPress={() => void state.reload()} /></>}</Screen>;
}
export function LiveTask({ onBack, taskId }: LiveProps) {
  const load = useCallback(async () => {
    const owner = await account();
    const task = taskId ? await taskById(taskId) : null;
    const tasks = task ? [] : await assignedTasks();
    return { ...owner, task, tasks };
  }, [taskId]);
  const state = useLive(load, { pollMs: 15000, events: true, ...(taskId ? { taskId } : {}) }); const action = useAction(); const task = state.data?.task;
  const [sharingTaskId, setSharingTaskId] = useState<string | null>(null);
  const [shareError, setShareError] = useState('');
  const progress = task ? nextStatus[task.status] : undefined;
  const own = !!task && task.assigned_hero_id === state.data?.profile.id;
  const shareable = own && ['assigned', 'accepted', 'en_route', 'arrived', 'started', 'in_progress', 'proof_submitted'].includes(task.status);
  const liveTaskId = task?.id;
  const liveHeroId = state.data?.profile.id;
  const sharing = shareable && sharingTaskId === liveTaskId;
  useEffect(() => {
    if (!sharing || !liveTaskId || !liveHeroId) return;
    let active = true;
    let watcher: Location.LocationSubscription | undefined;
    const send = async (position: Location.LocationObject) => {
      if (!active) return;
      const { error } = await requireSupabase().from('hero_locations').insert({ hero_id: liveHeroId, task_id: liveTaskId, latitude: position.coords.latitude, longitude: position.coords.longitude, accuracy_m: position.coords.accuracy, recorded_at: new Date(position.timestamp).toISOString() });
      if (active && error) { setShareError(error.message); setSharingTaskId(null); }
    };
    void (async () => {
      try {
        const permission = await Location.requestForegroundPermissionsAsync();
        if (permission.status !== 'granted') throw new Error('Allow location access to share your position with this customer.');
        if (!active) return;
        await send(await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }));
        if (!active) return;
        watcher = await Location.watchPositionAsync({ accuracy: Location.Accuracy.High, timeInterval: 12000, distanceInterval: 20 }, position => { void send(position); });
        if (!active) watcher.remove();
      } catch (error) { if (active) { setShareError(error instanceof Error ? error.message : 'Live location unavailable'); setSharingTaskId(null); } }
    })();
    return () => { active = false; watcher?.remove(); };
  }, [sharing, liveTaskId, liveHeroId]);
  return <Screen><Header title={task?.task_number ?? 'Your tasks'} onBack={onBack} /><LoadState {...state} /><ActionError error={action.error} />{state.data && !state.loading && <>{!task ? <>{state.data.tasks.length ? state.data.tasks.map(t => <TaskSummary key={t.id} task={t} />) : <Notice title="No assigned tasks">Open Nearby to review a request and claim it.</Notice>}<Button label="Find tasks" onPress={() => go('nearby')} /></> : <><Card><Pill label={task.status.replaceAll('_', ' ')} tone="green" /><Text style={ui.title}>{task.title}</Text><Text style={ui.copy}>{task.description}</Text><TaskRequirements task={task} /><InfoRow label="Payment method" value={task.payment_method} />{own && <InfoRow label="Customer payment" value={customerPaymentStatus(task)} />}<InfoRow label="Purchase budget" value={money(Number(task.purchase_budget_paise) / 100)} /><Text style={ui.copy}>The purchase budget is for task expenses. Hero earnings are not estimated here.</Text></Card>
    <TaskMediaCard taskId={task.id} title="Customer’s task brief" />
    {own && <HeroWorkNotes key={task.id} taskId={task.id} editable={canEditWorkNotes(task, state.data.profile)} />}
    {task.customer_budget_paise != null && <Card><InfoRow label={task.booking_mode === 'quote' ? 'Customer budget' : 'Customer cash offer'} value={money(Number(task.customer_budget_paise) / 100)} /><Text style={ui.copy}>{task.booking_mode === 'quote' ? 'Submit your own price for the customer to review.' : 'This is the offered cash amount before you claim the task.'}</Text></Card>}
    {own && <TaskRoute key={task.id} task={task} />}
    {own && <HeroCompletionCode taskId={task.id} taskStatus={task.status} taskVersion={task.version} onVerified={state.reload} />}
    <SectionTitle title={own ? 'Task stops' : 'Task locations'} />{own ? [...task.task_stops].sort((a, b) => a.sequence_no - b.sequence_no).map(stop => <Card key={stop.id}><Pill label={stop.kind} /><Text style={ui.copy}>{Object.entries(stop.address_snapshot).filter(([key, v]) => typeof v === 'string' && !key.startsWith('google_maps_')).map(([, v]) => v).join(', ') || 'Address details unavailable'}</Text>{stop.instructions && <Text style={ui.copy}>{stop.instructions}</Text>}</Card>) : <><Text style={ui.copy}>Task locations are shown on the map. Full address details appear after assignment.</Text>{coordinatesForTask(task).length > 0 && <MapplsMap points={coordinatesForTask(task).map(stop => ({ id: `preview-${stop.sequence_no}`, latitude: stop.latitude, longitude: stop.longitude, label: `Stop ${stop.sequence_no + 1}`, kind: 'task' }))} height={230} />}{[...coordinatesForTask(task)].sort((a, b) => a.sequence_no - b.sequence_no).map(stop => <Card key={stop.sequence_no}><Text style={ui.copy}>Stop {stop.sequence_no + 1} · Shown on map</Text></Card>)}</>}
    {!task.assigned_hero_id && ['requested', 'finding_hero'].includes(task.status) && (task.booking_mode === 'quote'
      ? <><Button disabled={action.busy || !state.data.hero.is_online || state.data.profile.status !== 'active'} label="Submit a bid" onPress={() => go('quote', task.id)} /><Text style={ui.copy}>An active, online TaskHero account is required to bid. The bid screen checks whether this request is still open.</Text></>
      : <><Button disabled={action.busy || !!claimability(task) || !state.data.hero.is_online || state.data.profile.status !== 'active'} label={action.busy ? 'Claiming…' : 'Claim task'} onPress={() => void action.run(async () => { try { await claim(task, await currentPosition()); } finally { await state.reload(); } })} /><Text style={ui.copy}>{claimability(task) ?? 'Online availability and location access are required. The server confirms whether this request is still available.'}</Text></>)}
    {own && <><Button variant="secondary" label="Task chat" onPress={() => go('chat', task.id)} />{shareable && <Card><Text style={ui.title}>Live location</Text><Text style={ui.copy}>With your permission, share your location with this task’s customer while this screen is open. Sharing stops when you leave or close it.</Text><Button variant="secondary" label={sharing ? 'Stop sharing location' : 'Share live location'} onPress={() => { setShareError(''); setSharingTaskId(sharing ? null : task.id); }} />{shareError ? <Text style={ui.copy}>{shareError}</Text> : null}</Card>}{progress && <Button disabled={action.busy} label={action.busy ? 'Updating…' : progress.label} onPress={() => void action.run(async () => { try { await transition(task, progress.to); } finally { await state.reload(); } })} />}{['started', 'in_progress'].includes(task.status) && <Button label="Completion proof" onPress={() => go('proof', task.id)} />}{!progress && task.status !== 'in_progress' && <Notice title="Current task status">This status is updated by the customer or the platform. Refresh to see the latest progress.</Notice>}</>}
    <Button variant="secondary" label="Refresh task" onPress={() => void state.reload()} /><Button variant="ghost" label="Get support" onPress={() => go('support', task.id)} />
  </>}</>}</Screen>;
}

const editorial = StyleSheet.create({
  welcome: { backgroundColor: '#F1F7DF', borderRadius: 26, padding: 22, borderColor: '#E7E8E2' },
  welcomeIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#CBFF00', alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  headline: { fontFamily: heroFont, fontSize: 27, lineHeight: 34, fontWeight: '800', letterSpacing: -.8, color: '#101408' },
  welcomeCopy: { fontFamily: heroFont, fontSize: 14, lineHeight: 22, color: '#73756D', marginBottom: 8 },
});

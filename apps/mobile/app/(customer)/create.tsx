import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Body, Button, Card, Field, Header, Screen, Segmented } from '../../src/features/customer/ui';
import { MediaPlayer } from '../../src/features/hero/quoteMedia';
import { colors, font, radius } from '../../src/features/customer/theme';
import { useCategories, useLive, LoadState, userId, uuid } from '../../src/features/customer/live';
import { saveDraft, type Draft } from '../../src/features/customer/draft';
import { recordingTaskMedia, forgetMediaFile, pickTaskMedia, type TaskMediaAttachment } from '../../src/features/customer/taskMedia';
import { fetchDrivingRoute, LocationField, MapplsMap, type MapPoint, type RouteSummary } from '../../src/features/maps';
import { BookingVoiceField } from '../../src/features/customer/BookingVoiceField';
import { BookingTiming } from '../../src/features/customer/BookingTiming';
import { scheduleLabel, scheduledIST } from '../../src/features/customer/bookingSchedule';
import type { HelperRequirements } from '../../src/features/customer/helperRequirements';
import { validateHelperRequirements } from '../../src/features/customer/helperRequirements';
import type { ChatAttachment } from '../../src/features/chat/attachments';
export default function CreateTask() {
 const catalog=useCategories();
 return <CreateTaskView catalog={catalog}/>;
}
export function CreateTaskView({catalog,categoryId,onDemoSubmit,onBack}:{catalog:ReturnType<typeof useCategories>;paymentOptions?:ReturnType<typeof useLive<boolean>>;categoryId?:string;onDemoSubmit?:(draft:Draft)=>Promise<void>;onBack?:()=>void}) {
    const params=useLocalSearchParams<{category?:string}>();
    const [chosenType, setChosenType] = useState<string>();
    const [typesOpen, setTypesOpen] = useState(false);
    const selectedCategory = chosenType ?? categoryId ?? params.category;
    const category = catalog.data?.find(item => item.id === selectedCategory || item.slug === selectedCategory) || (!selectedCategory ? catalog.data?.find(item => item.slug === 'custom') : undefined);
    const [title, setTitle] = useState(''), [description, setDescription] = useState(''), [timing, setTiming] = useState('Now'), [scheduled, setScheduled] = useState(''), [budget, setBudget] = useState('');
    const [paymentMethod, setPaymentMethod] = useState<'cash' | 'online'>('cash');
    const [step, setStep] = useState<'timing' | 'details'>('timing');
    const [inputMode, setInputMode] = useState('Type');
    const [helperRequirements, setHelperRequirements] = useState<Pick<HelperRequirements, 'helperType' | 'vehicle'>>({ helperType: 'regular', vehicle: 'none' });
    const [durationText, setDurationText] = useState('');
    const [customHours, setCustomHours] = useState(false);
    const [pendingVehicle, setPendingVehicle] = useState<Exclude<HelperRequirements['vehicle'], 'none'> | null>(null);
    const [vehicleService, setVehicleService] = useState('Driving only');
    const [attachmentOpen, setAttachmentOpen] = useState(false);
    const service = category?.slug.toLowerCase() || '';
    const pickup = /pickup|pick-up/.test(service);
    const shopping = /shopping/.test(service);
    const assistant = /assistant/.test(service);
    const requiredRoute = pickup || shopping;
    const brief = pickup
        ? { title: 'What do you need picked up?', example: 'e.g. Deliver a dress from Gandhinagar to Saravanampatti', description: 'What should the TaskHero pick up and drop off?', details: 'List the items, quantity, contact instructions and any special care.' }
        : shopping
        ? { title: 'What do you need bought?', example: 'e.g. Buy groceries and deliver them home', description: 'Shopping list and delivery instructions', details: 'List items, quantities, preferred shop and any substitutions.' }
        : assistant
        ? { title: 'What do you need help with?', example: 'e.g. Help with an appointment or everyday errands', description: 'What should your personal assistant do?', details: 'Describe the help, time required and any access instructions.' }
        : { title: 'Task title', example: 'What do you need done?', description: 'Task description', details: 'Describe the task and the result you need.' };
    const [media, setMedia] = useState<TaskMediaAttachment>();
    const [pickingMedia, setPickingMedia] = useState(false);
    const [recordings, setRecordings] = useState<TaskMediaAttachment[]>([]);
    const [titleRecording, setTitleRecording] = useState(false), [descriptionRecording, setDescriptionRecording] = useState(false);
    const [savingRecording, setSavingRecording] = useState(false);
    const changeTitleRecording = useCallback((active: boolean) => setTitleRecording(active), []);
    const changeDescriptionRecording = useCallback((active: boolean) => setDescriptionRecording(active), []);
    const recordingBusy = titleRecording || descriptionRecording || savingRecording;
    const acceptRecording = async (file: ChatAttachment, purpose: 'title' | 'description') => {
        setSavingRecording(true); setError('');
        try {
            const next = await recordingTaskMedia(file, purpose);
            setRecordings(current => [...current.filter(item => item.purpose !== purpose), next]);
        } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to save recording.'); }
        finally { setSavingRecording(false); }
    };
    const [editingStop, setEditingStop] = useState<number | null>(null);
    const [selectedLocations, setSelectedLocations] = useState<(MapPoint | undefined)[]>([undefined]);
    const locations = useMemo(() => requiredRoute && selectedLocations.length < 2 ? [...selectedLocations, undefined] : selectedLocations, [requiredRoute, selectedLocations]);
    const setLocations = (update: (current: (MapPoint | undefined)[]) => (MapPoint | undefined)[]) => {
        setSelectedLocations(current => update(requiredRoute && current.length < 2 ? [...current, undefined] : current));
    };
    const [routeInfo, setRouteInfo] = useState<{
        key: string;
        summary: RouteSummary | null;
    } | null>(null);
    const locationKey = JSON.stringify(locations);
    const route = routeInfo?.key === locationKey ? routeInfo.summary : null;
    const [busy, setBusy] = useState(false), [error, setError] = useState('');
    const pickMedia = async () => { setError(''); setPickingMedia(true); try {
        const picked = await pickTaskMedia();
        if (picked) { forgetMediaFile(media); setMedia(picked); }
    } catch (e) {
        setError(e instanceof Error ? e.message : 'Unable to select attachment.');
    } finally { setPickingMedia(false); } };
    useEffect(() => { let current = true; const selected = locations.filter((p): p is MapPoint => !!p); if (selected.length > 1)
        void fetchDrivingRoute(selected).then(r => { if (current)
            setRouteInfo({ key: JSON.stringify(locations), summary: r }); }).catch(() => { }); return () => { current = false; }; }, [locations]);
    const review = async () => { if (recordingBusy || busy) return; setError(''); setBusy(true); try {
        if (!category)
            throw new Error('Choose an available category.');
        if ((!recordings.some(item => item.purpose === 'title') && title.trim().length < 3) || (title.trim().length > 0 && title.trim().length < 3) || title.trim().length > 160)
            throw new Error('Enter a title between 3 and 160 characters.');
        if ((!recordings.some(item => item.purpose === 'description') && description.trim().length < 3) || (description.trim().length > 0 && description.trim().length < 3) || description.trim().length > 5000)
            throw new Error('Enter task details between 3 and 5,000 characters.');
        const durationCount = Number(durationText);
        if (durationText && (!/^\d+$/.test(durationText) || durationCount < 1 || durationCount > 720))
            throw new Error('Choose a duration between 1 and 720 whole hours.');
        const amount = budget.trim();
        const budgetPaise = amount ? Math.round(Number(amount) * 100) : null;
        if (budgetPaise !== null && (!/^\d+(?:\.\d{1,2})?$/.test(amount) || !Number.isSafeInteger(budgetPaise) || budgetPaise <= 0))
            throw new Error('Enter a positive budget with up to two decimal places.');
        const missingStop = locations.findIndex(point => !point);
        if (missingStop !== -1) {
            setEditingStop(missingStop);
            throw new Error(`Choose a location for stop ${missingStop + 1} before continuing.`);
        }
        const points = locations.filter((p): p is MapPoint => !!p);
        if (points.some(p => !Number.isFinite(p.latitude) || !Number.isFinite(p.longitude) || Math.abs(p.latitude) > 90 || Math.abs(p.longitude) > 180))
            throw new Error('Select a location with valid coordinates.');
        let scheduledFor: string | null = null;
        if (timing === 'Schedule') {
            scheduledFor = scheduledIST(scheduled);
        }
        const brief = [description.trim(), ...recordings.map(item => `Task ${item.purpose} recording: ${item.name}`)].filter(Boolean).join('\n');
        if (brief.length > 5000) throw new Error('Shorten task details to leave room for recording labels (maximum 5,000 characters).');
        const owner = onDemoSubmit ? 'demo-customer' : await userId();
        const key = uuid();
        const draft: Draft = {
            owner, key, categoryId: category.id, categoryName: category.name.en || category.slug,
            title: title.trim() || `Voice task: ${category.name.en || category.slug}`,
            description: brief, recordings, budgetPaise, paymentMethod,
            pricingMode: 'admin_review', bookingMode: 'instant',
            timing: timing === 'Now' ? 'asap' : 'scheduled', scheduledFor, points,
            helperRequirements: validateHelperRequirements({
                ...helperRequirements,
                ...(helperRequirements.vehicle !== 'none' && { vehicleMode: vehicleService === 'Driving only' ? 'driving_only' : 'with_vehicle' }),
                durationUnit: 'hours',
                durationCount: durationText ? durationCount : null,
            }),
            ...(media ? { media } : {}),
        };
        if(onDemoSubmit){await onDemoSubmit(draft);return;}
        await saveDraft(draft);
        router.push({ pathname: '/(customer)/review', params: { draft: key } });
    }
    catch (e) {
        setError(e instanceof Error ? e.message : 'Unable to save draft.');
    }
    finally {
        setBusy(false);
    } };
    if (step === 'timing') {
        return <BookingTiming serviceName={category?.name.en || category?.slug} onBack={onBack} scheduled={scheduled}
            onNow={() => { setTiming('Now'); setStep('details'); }}
            onSchedule={next => { setScheduled(next); setTiming('Schedule'); setStep('details'); }}/>;

    }
    const editTiming = () => { if (!busy && !recordingBusy && !pickingMedia) setStep('timing'); };
    if (catalog.loading || catalog.error || !category)
        return <Screen><Header title="Book a task" onBack={editTiming}/><LoadState {...catalog} empty="This category is unavailable. Choose a service to continue." onRetry={catalog.refresh}/><Button label="Choose service" onPress={() => router.replace('/(customer)/services')}/></Screen>;
    return <View style={styles.page}><Screen><Header title="Book a task" onBack={editTiming}/>
    <View style={styles.typeRow}><Text style={styles.label}>{timing === 'Now' ? 'Book now' : scheduleLabel(scheduled)}</Text>
      <Button label="Edit timing" variant="ghost" disabled={busy || recordingBusy || pickingMedia} onPress={editTiming}/>
    </View>
    <Card>
    <Segmented items={['Voice', 'Type']} value={inputMode} onChange={next => { if (!recordingBusy) setInputMode(next); }}/>
    {inputMode === 'Voice' ? <View style={styles.block}><BookingVoiceField purpose="title" media={recordings.find(item => item.purpose === 'title')} disabled={busy || descriptionRecording || savingRecording} onReady={file => { void acceptRecording(file, 'title'); }} onRemove={() => setRecordings(current => current.filter(item => item.purpose !== 'title'))} onError={setError} onRecordingChange={changeTitleRecording}/><BookingVoiceField purpose="description" media={recordings.find(item => item.purpose === 'description')} disabled={busy || titleRecording || savingRecording} onReady={file => { void acceptRecording(file, 'description'); }} onRemove={() => setRecordings(current => current.filter(item => item.purpose !== 'description'))} onError={setError} onRecordingChange={changeDescriptionRecording}/></View> : <View style={styles.block}><Field label={brief.title} placeholder={brief.example} value={title} onChangeText={setTitle} maxLength={160}/><Field label={brief.description} placeholder={brief.details} multiline value={description} onChangeText={setDescription} maxLength={5000}/></View>}
    {(recordings.length > 0 && inputMode === 'Type') && <Body muted>Your saved voice recordings are included. Switch to Voice to listen or remove them.</Body>}
    {(!!title.trim() || !!description.trim()) && inputMode === 'Voice' && <Body muted>Your typed details are included. Switch to Type to edit them.</Body>}
    <Pressable accessibilityRole="button" accessibilityLabel={`Choose task type, currently ${category.name.en || category.slug}`} onPress={() => setTypesOpen(true)} style={styles.typeRow}>
        <Text style={styles.label}>Task type</Text><View style={styles.categoryValue}><Text style={styles.addStopText}>{category.name.en || category.slug}</Text><Ionicons name="chevron-down" size={18} color={colors.green}/></View>
    </Pressable>
    {typesOpen && <ChoiceDialog title="Choose task type" onClose={() => setTypesOpen(false)}>
        {catalog.data?.map(item => <Choice key={item.id} label={item.name.en || item.slug} selected={category.id === item.id} onPress={() => { setChosenType(item.id); setTypesOpen(false); }}/>)}
    </ChoiceDialog>}
    </Card>
    <Card>
      <Text style={styles.label}>Helper</Text>
      <View style={styles.choices}>{(['regular', 'heavy'] as const).map(type =>
        <Choice key={type} label={type === 'regular' ? 'Regular' : 'Heavy'}
          detail={type === 'regular' ? 'Errands and everyday tasks' : 'Lifting and moving bulky items'}
          selected={helperRequirements.helperType === type} onPress={() => setHelperRequirements(current => ({ ...current, helperType: type }))}/>
      )}</View>
      <Text style={styles.label}>Vehicle</Text>
      <Segmented items={Object.values(vehicleLabels)} value={vehicleLabels[helperRequirements.vehicle]} onChange={next => {
        const vehicle = vehicleTypes.find(type => vehicleLabels[type] === next);
        if (vehicle === 'none') setHelperRequirements(current => ({ ...current, vehicle }));
        else if (vehicle) setPendingVehicle(vehicle);
      }}/>
      {helperRequirements.vehicle !== 'none' && <Text style={styles.stopLabel}>{vehicleLabels[helperRequirements.vehicle]} · {vehicleService}</Text>}
      {pendingVehicle && <ChoiceDialog title={`${vehicleLabels[pendingVehicle]} service`} onClose={() => setPendingVehicle(null)}>
        {['Driving only', 'With vehicle'].map(mode => <Choice key={mode} label={mode}
          detail={mode === 'Driving only' ? 'You provide the vehicle.' : 'The helper brings the vehicle.'}
          selected={helperRequirements.vehicle === pendingVehicle && vehicleService === mode}
          onPress={() => {
            setHelperRequirements(current => ({ ...current, vehicle: pendingVehicle }));
            setVehicleService(mode);
            setPendingVehicle(null);
          }}/>)}
      </ChoiceDialog>}
    </Card>
    <Button label={attachmentOpen ? 'Hide attachment options' : media ? 'View attachment' : 'Add an attachment'} variant="ghost" onPress={() => setAttachmentOpen(!attachmentOpen)}/>
    {attachmentOpen &&     <Card><View style={styles.assistantHead}><Ionicons name="attach-outline" size={25} color={colors.green}/><Text style={styles.label}>Add an audio or video brief</Text></View><Body muted>Explain the task in your own words. Choose one file up to 25 MB.</Body>{media && <MediaPlayer media={{ id: media.id, kind: media.kind, url: media.uri }} label="Your task brief preview" />}{media && <Body>{media.name} · {(media.sizeBytes / (1024 * 1024)).toFixed(1)} MB</Body>}<Button label={pickingMedia ? 'Selecting…' : media ? 'Replace attachment' : 'Choose audio or video'} variant="secondary" disabled={pickingMedia || busy} onPress={() => { void pickMedia(); }}/>{media && <Button label="Clear attachment" variant="ghost" disabled={pickingMedia || busy} onPress={() => { forgetMediaFile(media); setMedia(undefined); setError(''); }}/>}</Card>}
 {locations.map((point, index) => {
    const label = locations.length === 1 ? 'Task location' : index === 0 ? (shopping ? 'Shopping location' : 'Pickup location') : index === locations.length - 1 ? 'Drop-off location' : `Stop ${index + 1}`;
    const expanded = editingStop === index || !point;
    const summary = point?.label || 'Choose location';
    return <View key={index} style={styles.stopGroup}>
      <View style={styles.stop}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${label}, ${summary}`}
          accessibilityState={{ expanded }} style={styles.stopSummary}
          onPress={() => setEditingStop(expanded ? null : index)}>
          <View style={styles.summaryText}><Text style={styles.stopLabel}>{label}</Text>
            <Text numberOfLines={2} style={styles.addStopText}>{summary}</Text></View>
          <Ionicons name={point ? 'checkmark-circle' : expanded ? 'chevron-up' : 'chevron-down'} size={18} color={colors.green}/>
        </Pressable>
        {(index > 1 || (index === 1 && !requiredRoute)) &&
          <Pressable accessibilityRole="button" accessibilityLabel={`Remove stop ${index + 1}`} style={styles.remove}
            onPress={() => {
              setEditingStop(null);
              setLocations(current => current.filter((_, i) => i !== index));
            }}><Ionicons name="close" size={18} color={colors.danger}/></Pressable>}
      </View>
      {expanded && <LocationField label={label} placeholder="Address or landmark" value={point} onChange={next => {
        setLocations(current => current.map((location, i) => i === index ? next : location));
        if (next) { setEditingStop(null); setError(''); }
      }}/>}
    </View>;
 })}
 <Pressable accessibilityRole="button" style={styles.addStop} onPress={() => setLocations(current => [...current, undefined])}><Ionicons name="add-outline" size={20} color={colors.green}/><Text style={styles.addStopText}>Add another location</Text></Pressable>{locations.filter(Boolean).length > 1 && <View style={styles.mapBlock}><Text style={styles.mapTitle}>Pickup and drop-off</Text><Text style={styles.mapMeta}>{route ? `${route.distanceKm} km · about ${route.durationMin} min` : 'Check both pins before reviewing your task'}</Text><MapplsMap points={locations.filter((p): p is MapPoint => !!p)} route={route?.coordinates} height={220}/></View>}

 <Card><Text style={styles.label}>Payment method</Text><Segmented items={['Cash', 'UPI']} value={paymentMethod === 'online' ? 'UPI' : 'Cash'} onChange={next => setPaymentMethod(next === 'UPI' ? 'online' : 'cash')}/><Body muted>{paymentMethod === 'online' ? 'Pay using the company UPI details or QR shared by admin after your task is reviewed. Payment is confirmed by admin.' : 'Pay cash after your task is complete.'}</Body></Card>
 <View style={styles.stopGroup}><Text style={styles.label}>Hours (optional)</Text>
    <View style={styles.choices}>{['1', '2', '4', '8', '12', 'Custom'].map(value => {
        const custom = value === 'Custom';
        const selected = custom ? customHours : !customHours && durationText === value;
        return <Choice key={value} label={custom ? value : `${value}h`} selected={selected} onPress={() => {
            setCustomHours(custom && !selected);
            setDurationText(selected || custom ? '' : value);
        }}/>;
    })}</View>
    {customHours && <Field label="Custom hours" placeholder="1–720" keyboardType="number-pad" value={durationText} onChangeText={setDurationText} maxLength={3}/>}
 </View>
 <Field label="Budget in rupees (optional)" placeholder="₹250" keyboardType="decimal-pad" value={budget} onChangeText={setBudget} hint="Admin reviews your task before it is offered to TaskHeroes."/>
 {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}</Screen><SafeAreaView style={styles.dock}><View style={styles.dockInner}><Button label={busy ? 'Saving…' : 'Review task'} disabled={busy || recordingBusy || pickingMedia} onPress={() => { void review(); }}/></View></SafeAreaView></View>;
}
function Choice({label, detail, selected, onPress}: {label: string; detail?: string; selected: boolean; onPress: () => void}) {
    return <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress}
        style={[styles.option, selected && styles.selected]}>
        <Text style={styles.optionLabel}>{label}</Text>{detail && <Text style={styles.stopLabel}>{detail}</Text>}
    </Pressable>;
}
function ChoiceDialog({title, onClose, children}: {title: string; onClose: () => void; children: ReactNode}) {
    return <Modal transparent animationType="fade" onRequestClose={onClose}>
        <View style={styles.scrim}><View accessibilityViewIsModal style={styles.dialog}>
            <Text accessibilityRole="header" style={styles.label}>{title}</Text>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.stopGroup}>{children}</ScrollView>
            <Button label="Cancel" variant="ghost" onPress={onClose}/>
        </View></View>
    </Modal>;
}
const vehicleTypes = ['none', '2w', '3w', '4w'] as const;
const vehicleLabels = { none: 'None', '2w': '2 wheeler', '3w': '3 wheeler', '4w': '4 wheeler' };
const styles = StyleSheet.create({
    choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    option: { flexGrow: 1, flexShrink: 1, minHeight: 44, paddingVertical: 8, paddingHorizontal: 12, borderWidth: 1, borderColor: colors.line, borderRadius: radius.sm, justifyContent: 'center', gap: 3 },
    optionLabel: { fontFamily: font, color: colors.ink, fontSize: 14, fontWeight: '700' },
    selected: { backgroundColor: colors.mint, borderColor: colors.green },
    scrim: { flex: 1, backgroundColor: 'rgba(16,20,8,0.45)', justifyContent: 'center', alignItems: 'center', padding: 20 },
    dialog: { width: '100%', maxWidth: 420, maxHeight: '85%', padding: 18, gap: 12, backgroundColor: colors.surface, borderRadius: radius.md },
    categoryValue: { flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1 },
    typeRow: { minHeight: 44, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
    page: { flex: 1, backgroundColor: colors.canvas },
    dock: { backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.line },
    dockInner: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 12 },
    error: { fontFamily: font, fontSize: 14, lineHeight: 21, color: colors.danger },
    assistantHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    stopGroup: { gap: 8 },
    stopSummary: { flex: 1, minHeight: 56, paddingHorizontal: 14, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.surface, borderRadius: radius.md, borderColor: colors.line, borderWidth: 1 },
    summaryText: { flex: 1, gap: 2 },
    stopLabel: { fontFamily: font, fontSize: 13, color: colors.muted },
    stop: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
    remove: { width: 44, height: 56, borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
    addStop: { minHeight: 56, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.surface },
    addStopText: { fontFamily: font, color: colors.green, fontSize: 14, fontWeight: '700' },
    block: { gap: 14 }, label: { fontFamily: font, color: colors.ink, fontSize: 17, fontWeight: '700' },
    mapBlock: { gap: 12, borderRadius: radius.md, overflow: 'hidden' },
    mapTitle: { fontFamily: font, fontSize: 20, fontWeight: '800', color: colors.ink },
    mapMeta: { fontFamily: font, fontSize: 14, color: colors.muted },
});

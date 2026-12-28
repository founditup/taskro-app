import AsyncStorage from '@react-native-async-storage/async-storage';
import { requireSupabase } from '../../lib/supabase';
import type { MapPoint } from '../maps';
import { rows, userId, type Task } from './live';
import { missingSettingsSchema, normalizeSettings } from './payment';
import type { TaskMediaAttachment } from './taskMedia';
import { validateHelperRequirements, serializeHelperRequirements, parseHelperRequirements, type HelperRequirements } from './helperRequirements';
export type Draft = {
    owner: string;
    key: string;
    categoryId: string;
    categoryName: string;
    title: string;
    description: string;
    budgetPaise: number | null;
    pricingMode?: 'admin_review';
    paymentMethod?: 'cash' | 'online';
    bookingMode: 'instant' | 'quote';
    timing: 'asap' | 'scheduled';
    scheduledFor: string | null;
    points: MapPoint[];
    taskId?: string;
    media?: TaskMediaAttachment;
    recordings?: TaskMediaAttachment[];
    helperRequirements?: HelperRequirements;
    instructions?: string | null;
};
const storageKey = (owner: string, key: string) => `customer-booking:${owner}:${key}`;
type SavedTask = Task & { pricing_status?: string; payment_method: string; customer_budget_paise: number | null; estimated_duration_minutes?: number | null };

export async function onlinePaymentAvailable() {
    const { data, error } = await requireSupabase().from('offline_payment_settings')
        .select('is_active,instructions,payment_link,upi_vpa,upi_payee,upi_qr_path').eq('id', 1).maybeSingle();
    if (error && missingSettingsSchema(error)) return false;
    if (error) throw new Error('Unable to check admin payment options. Please try again or choose cash.');
    return !!data && !!normalizeSettings(data);
}

export async function saveDraft(draft: Draft) {
    if (draft.helperRequirements) validateHelperRequirements(draft.helperRequirements);
    await AsyncStorage.setItem(storageKey(draft.owner, draft.key), JSON.stringify(draft));
}
export async function loadDraft(key: string) {
    const owner = await userId();
    const raw = await AsyncStorage.getItem(storageKey(owner, key));
    if (!raw)
        throw new Error('This draft is unavailable. Create a task to continue.');
    const draft = JSON.parse(raw) as Draft;
    if (draft.owner !== owner || draft.key !== key)
        throw new Error('This draft belongs to another session.');
    await (await import('./taskMedia')).restoreTaskMedia(draft);
    return draft;
}
export async function submitDraft(draft: Draft, prepareMedia?: (taskId: string) => Promise<void>) {
    const requirements = draft.helperRequirements === undefined ? null : validateHelperRequirements(draft.helperRequirements);
    const rawMinutes = requirements?.durationCount != null ? requirements.durationCount * (requirements.durationUnit === 'days' ? 1440 : 60) : null;
    const durationMinutes = rawMinutes === null ? null : Math.round(rawMinutes);
    if (rawMinutes !== null && durationMinutes !== null && (durationMinutes < 1 || durationMinutes > 2147483647 || Math.abs(rawMinutes - durationMinutes) > 1e-7))
        throw new Error('Choose a duration that converts to a positive whole number of minutes.');
    const paymentMethod = draft.paymentMethod ?? 'cash'; // Drafts saved before the choice existed are cash.
    if (paymentMethod !== 'cash' && paymentMethod !== 'online')
        throw new Error('Choose a supported payment method.');
    const owner = await userId();
    if (owner !== draft.owner)
        throw new Error('Sign in with the account that created this draft.');
    if (!draft.points.length || draft.points.some(point => !Number.isFinite(point.latitude) || !Number.isFinite(point.longitude) || Math.abs(point.latitude) > 90 || Math.abs(point.longitude) > 180))
        throw new Error('Select valid task locations before submitting.');
    const adminReview = draft.pricingMode === 'admin_review';
    if (adminReview && draft.budgetPaise !== null && (!Number.isSafeInteger(draft.budgetPaise) || draft.budgetPaise <= 0))
        throw new Error('Enter a positive budget or leave it blank.');
    if (!adminReview && (draft.budgetPaise === null || !Number.isSafeInteger(draft.budgetPaise) || draft.budgetPaise < 5000))
        throw new Error('Enter a task amount of at least ₹50.');
    const assertFutureSchedule = () => {
        if (draft.timing === 'scheduled' && (!draft.scheduledFor || !Number.isFinite(Date.parse(draft.scheduledFor)) || Date.parse(draft.scheduledFor) <= Date.now()))
            throw new Error('Choose a future scheduled time before submitting.');
    };
    const client = requireSupabase();
    let tasks = await rows<SavedTask>(client.from('tasks').select('*').eq('customer_id', owner).eq('idempotency_key', draft.key));
    if (!tasks.length) {
        assertFutureSchedule();
        if (!adminReview && paymentMethod === 'online' && !await onlinePaymentAvailable())
            throw new Error('Admin payment details are not available. Choose cash or try again later.');
        const inserted = await client.from('tasks').insert({ customer_id: owner, category_id: draft.categoryId, title: draft.title, description: draft.description, ...(requirements ? { instructions: serializeHelperRequirements(requirements, draft.instructions), estimated_duration_minutes: durationMinutes } : draft.instructions !== undefined ? { instructions: draft.instructions } : {}), customer_budget_paise: draft.budgetPaise, ...(adminReview ? { pricing_status: 'collecting' } : {}), booking_mode: adminReview ? 'instant' : draft.bookingMode, timing: draft.timing, scheduled_for: draft.scheduledFor, payment_method: paymentMethod, status: 'draft', idempotency_key: draft.key }).select('*');
        if (inserted.error && inserted.error.code !== '23505')
            throw new Error(inserted.error.message);
        // A second tap or device may have won the unique idempotency-key race.
        tasks = inserted.error ? await rows<SavedTask>(client.from('tasks').select('*').eq('customer_id', owner).eq('idempotency_key', draft.key)) : (inserted.data ?? []) as SavedTask[];
    }
    const task = tasks[0];
    if (!task)
        throw new Error('Task could not be created.');
    if (adminReview !== Boolean(task.pricing_status && task.pricing_status !== 'legacy'))
        throw new Error('This booking was saved with a different pricing process. Start a new booking.');
    if (task.payment_method !== paymentMethod || (task.pricing_status !== 'accepted' && (task.customer_budget_paise == null ? null : Number(task.customer_budget_paise)) !== draft.budgetPaise))
        throw new Error('This booking was saved with different payment details. Start a new booking.');
    if (requirements) {
        const saved = parseHelperRequirements((task as SavedTask & { instructions?: string | null }).instructions);
        if (!saved || JSON.stringify(saved) !== JSON.stringify(requirements))
            throw new Error('This booking was saved with different helper requirements. Start a new booking.');
        if (task.estimated_duration_minutes !== durationMinutes)
            throw new Error('This booking was saved with a different duration. Start a new booking.');
    }
    draft.taskId = task.id;
    await saveDraft(draft);
    if (task.status !== 'draft') {
        if (['cancelled', 'expired', 'failed', 'refunded'].includes(task.status))
            throw new Error('This booking is no longer active. Start a new booking.');
        return task.id;
    }
    if (adminReview && task.pricing_status !== 'collecting') return task.id;
    if (!adminReview && paymentMethod === 'online' && !await onlinePaymentAvailable())
        throw new Error('Admin payment details are not available. Choose cash or try again later.');
    assertFutureSchedule();
    const existing = await rows<{
        sequence_no: number;
    }>(client.from('task_stops').select('sequence_no').eq('task_id', task.id));
    const missing = draft.points.flatMap((point, index) => existing.some(stop => stop.sequence_no === index) ? [] : [{ task_id: task.id, sequence_no: index, kind: draft.points.length === 1 ? 'service' : index === 0 ? 'pickup' : index === draft.points.length - 1 ? 'dropoff' : 'waypoint', address_snapshot: { label: point.label, mappls_id: point.id, ...(point.googleMapsUrl ? { google_maps_url: point.googleMapsUrl } : {}), ...(point.googleMapsEmbedUrl ? { google_maps_embed_url: point.googleMapsEmbedUrl } : {}) }, latitude: point.latitude, longitude: point.longitude }]);
    for (const stop of missing) {
        const inserted = await client.from('task_stops').insert(stop).select('id');
        if (inserted.error && inserted.error.code !== '23505')
            throw new Error(inserted.error.message);
    }
    const savedStops = await rows<{ sequence_no: number }>(client.from('task_stops').select('sequence_no').eq('task_id', task.id));
    if (draft.points.some((_, index) => !savedStops.some(stop => stop.sequence_no === index)))
        throw new Error('A task location was not saved. Please try again.');
    if ([...(draft.media ? [draft.media] : []), ...(draft.recordings ?? [])].some(media => !media.recorded)) {
        if (!prepareMedia) throw new Error('Return to booking review to upload your task brief before publishing.');
        await prepareMedia(task.id);
    }
    if (adminReview) {
        const { error } = await client.rpc('submit_manual_pricing', { p_task_id: task.id });
        if (error) {
            const latest = await rows<SavedTask>(client.from('tasks').select('*').eq('id', task.id).eq('customer_id', owner));
            if (!['pending', 'question', 'offered', 'accepted', 'rejected'].includes(latest[0]?.pricing_status ?? ''))
                throw new Error(error.message);
        }
        return task.id;
    }
    const { error } = paymentMethod === 'cash'
        ? await client.rpc('submit_cash_task', { p_task_id: task.id })
        : await client.rpc('transition_task_status', { p_task_id: task.id, p_to: 'payment_pending', p_expected_version: task.version, p_payload: { payment_method: 'online' } });
    if (error) {
        // A concurrent submission may already have made the expected transition.
        const latest = await rows<SavedTask>(client.from('tasks').select('*').eq('id', task.id).eq('customer_id', owner));
        if (!latest[0] || latest[0].payment_method !== paymentMethod ||
            (paymentMethod === 'online' ? latest[0].status !== 'payment_pending' : latest[0].status !== 'requested'))
            throw new Error(error.message);
    }
    return task.id;
}

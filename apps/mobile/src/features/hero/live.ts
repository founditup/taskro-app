import { requireSupabase } from '../../lib/supabase';
import { availableCoordinatesForTask, claimability, withinWorkDistance, type StopPoint } from './eligibility';
export { claimability, coordinatesForTask, distanceKm, withinWorkDistance } from './eligibility';

export interface Account { avatar_path?: string | null;
  id: string; full_name: string; phone: string | null; role: string; status: string; created_at: string;
}
export interface Worker {
  user_id: string; bio: string | null; is_online: boolean; kyc_status: string;
  rating_average: number; rating_count: number; completed_tasks: number;
  service_radius_m: number; max_task_distance_m: number | null;
}
export interface Stop {
  id: string; sequence_no: number; kind: string; latitude: number; longitude: number;
  address_snapshot: Record<string, unknown>; instructions: string | null;
}
export interface Task {
  pricing_status?: string | null;
  approval_status?: string | null;
  id: string; task_number: string; title: string; description: string; instructions: string | null;
  status: string; booking_mode: string; version: number; assigned_hero_id: string | null; created_at: string;
  estimated_duration_minutes: number | null; payment_method: string; purchase_budget_paise: number; customer_budget_paise: number | null;
  cash_reconciliation_status: string;
  expires_at: string | null; categories: { name: Record<string, string>; required_proofs: string[] } | null;
  task_stops: Stop[];
  available_coordinates?: StopPoint[];
  task_payment?: TaskPayment | null;
}
export interface TaskPayment {
  id: string; status: string; amount_paise: number; captured_paise: number;
  refunded_paise: number; created_at: string;
}
function currentTaskCharge(payments: TaskPayment[]): TaskPayment | null {
  return payments.find(payment => payment.status === 'captured' && Number(payment.captured_paise) > Number(payment.refunded_paise))
    ?? payments[0] ?? null;
}
export interface Ticket { id: string; subject: string; description: string; status: string; category: string; created_at: string }
export interface Conversation { id: string; task_id: string; closed_at: string | null }
export interface Message { id: number; sender_id: string | null; kind: string; body: string | null; created_at: string }
export interface Proof { id: string; kind: string; note: string | null; storage_path: string | null; submitted_by: string; created_at: string }
export interface Checklist { id: string; title: string; is_required: boolean; completed_at: string | null; proof_required: boolean; proof_kind: string | null }
export interface Ledger { id: number; wallet_id: string; bucket: string; direction: string; amount_paise: number; reason: string; description: string | null; created_at: string }
export const taskSelect = '*, categories(name,required_proofs), task_stops(*)';
const taskPreviewSelect = '*, categories(name,required_proofs)';

export function checked<T>(result: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (result.error) throw new Error(result.error.message);
  if (result.data === null || result.data === undefined) throw new Error('The server returned no data. Please refresh and try again.');
  return result.data;
}
export async function identity() {
  const client = requireSupabase();
  const result = await client.auth.getUser();
  if (result.error) throw new Error(result.error.message);
  const user = result.data.user;
  if (!user) throw new Error('Sign in to your TaskHero account to continue.');
  return user.id;
}
export async function account() {
  const id = await identity();
  const client = requireSupabase();
  const [profile, hero] = await Promise.all([
    client.from('profiles').select('id,full_name,phone,role,status,created_at,avatar_path').eq('id', id).single(),
    client.from('hero_profiles').select('user_id,bio,is_online,kyc_status,rating_average,rating_count,completed_tasks,service_radius_m,max_task_distance_m').eq('user_id', id).single(),
  ]);
  const p = checked(profile) as Account;
  const h = checked(hero) as Worker;
  if (p.role !== 'hero') throw new Error('A TaskHero account is required.');
  return { profile: p, hero: h };
}
export async function setAvailability(value: boolean) {
  const { profile } = await account();
  if (profile.status !== 'active') throw new Error('Your account must be active to change availability.');
  checked(await requireSupabase().from('hero_profiles').update({ is_online: value }).eq('user_id', profile.id).select('user_id').single());
}
export async function updateHeroProfile(values: { bio?: string | null; service_radius_m?: number; max_task_distance_m?: number | null }) {
  const { profile } = await account();
  if (profile.status !== 'active') throw new Error('Your account must be active to edit work preferences.');
  checked(await requireSupabase().from('hero_profiles').update(values).eq('user_id', profile.id).select('user_id').single());
}
export async function assignedTasks() {
  const id = await identity();
  const client = requireSupabase();
  const tasks = checked(await client.from('tasks').select(taskSelect).eq('assigned_hero_id', id).order('created_at', { ascending: false }).limit(100)) as unknown as Task[];
  const onlineIds = tasks.filter(task => task.payment_method === 'online').map(task => task.id);
  if (!onlineIds.length) return tasks;
  const rows = checked(await client.from('payments').select('id,task_id,status,amount_paise,captured_paise,refunded_paise,created_at').in('task_id', onlineIds).eq('kind', 'task_charge').order('created_at', { ascending: false })) as (TaskPayment & { task_id: string })[];
  return tasks.map(task => ({ ...task, task_payment: currentTaskCharge(rows.filter(row => row.task_id === task.id)) }));
}
export async function taskById(id: string) {
  const client = requireSupabase();
  const heroId = await identity();
  const preview = checked(await client.from('tasks').select(taskPreviewSelect).eq('id', id).single()) as unknown as Omit<Task, 'task_stops'>;
  if (preview.assigned_hero_id === heroId) {
    const [stopsResult, paymentResult] = await Promise.all([
      client.from('task_stops').select('*').eq('task_id', id).order('sequence_no'),
      preview.payment_method === 'online'
        ? client.from('payments').select('id,status,amount_paise,captured_paise,refunded_paise,created_at').eq('task_id', id).eq('kind', 'task_charge').order('created_at', { ascending: false })
        : Promise.resolve(null),
    ]);
    const stops = checked(stopsResult) as Stop[];
    const task_payment = paymentResult ? currentTaskCharge(checked(paymentResult) as TaskPayment[]) : null;
    return { ...preview, task_stops: stops, task_payment } as Task;
  }
  const rows = checked(await client.rpc('available_task_stop_coordinates').eq('task_id', id));
  return { ...preview, task_stops: [], available_coordinates: availableCoordinatesForTask(rows, id) } as Task;
}
export function customerPaymentStatus(task: Task): string {
  if (task.payment_method === 'cash') {
    const status = task.cash_reconciliation_status;
    if (status === 'reconciled') return 'Cash reconciled';
    if (status === 'collected') return 'Cash collected; reconciliation pending';
    if (status === 'disputed') return 'Cash collection disputed';
    return 'Cash collection pending';
  }
  const payment = task.task_payment;
  if (!payment) return 'Payment pending verification';
  if (payment.status === 'refunded' || Number(payment.captured_paise) <= Number(payment.refunded_paise) && Number(payment.refunded_paise) > 0) return 'Refunded';
  if (payment.status === 'partially_refunded' || Number(payment.refunded_paise) > 0) return 'Partially refunded';
  if (payment.status === 'captured' && Number(payment.captured_paise) > 0) return 'Paid';
  if (payment.status === 'authorized') return 'Authorized; capture pending';
  if (payment.status === 'failed' || payment.status === 'cancelled') return `Payment ${payment.status}`;
  return 'Payment pending verification';
}
export async function availableTasks() {
  const client = requireSupabase();
  const tasks = checked(await client.from('tasks').select(taskPreviewSelect).in('status', ['requested', 'finding_hero']).eq('approval_status', 'approved').is('assigned_hero_id', null).or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`).order('created_at', { ascending: false }).limit(200)) as unknown as Omit<Task, 'task_stops'>[];
  if (!tasks.length) return [] as Task[];
  const rows = checked(await client.rpc('available_task_stop_coordinates').in('task_id', tasks.map(task => task.id)));
  return tasks.map(task => ({ ...task, task_stops: [], available_coordinates: availableCoordinatesForTask(rows, task.id) })) as Task[];
}
export async function claim(task: Task, position: { latitude: number; longitude: number }) {
  const reason = claimability(task);
  if (reason) throw new Error(reason);
  const { profile, hero } = await account();
  if (profile.status !== 'active' || !hero.is_online) {
    throw new Error('An active account and online availability are required to claim a task.');
  }
  if (!withinWorkDistance(task, position, hero)) {
    throw new Error('This task is outside your saved work distance preferences.');
  }
  checked(await requireSupabase().rpc('claim_task', { p_task_id: task.id, p_latitude: position.latitude, p_longitude: position.longitude }));
}
export async function transition(task: Task, to: string) {
  checked(await requireSupabase().rpc('transition_task_status', {
    p_task_id: task.id, p_to: to, p_expected_version: task.version, p_payload: {},
  }));
}
export async function tickets(category?: string) {
  const id = await identity();
  let query = requireSupabase().from('support_tickets').select('id,subject,description,status,category,created_at').eq('requester_id', id);
  if (category) query = query.eq('category', category);
  return checked(await query.order('created_at', { ascending: false }).limit(100)) as Ticket[];
}
export async function createTicket(subject: string, description: string, category = 'hero_support', taskId?: string) {
  const id = await identity();
  return checked(await requireSupabase().from('support_tickets').insert({ requester_id: id, category, subject, description, ...(taskId ? { task_id: taskId } : {}) }).select('id').single());
}
export async function finance() {
  const { profile } = await account();
  const id = profile.id;
  const client = requireSupabase();
  const wallets = checked(await client.from('wallets').select('id,currency').eq('user_id', id));
  if (!wallets.length) return { wallets, balances: [], ledger: [], payouts: [] };
  const ids = wallets.map(w => w.id as string);
  const [balances, ledger, payouts] = await Promise.all([
    client.from('wallet_balances').select('*').in('wallet_id', ids),
    client.from('wallet_ledger').select('*').in('wallet_id', ids).order('created_at', { ascending: false }).limit(100),
    client.from('payouts').select('id,wallet_id,amount_paise,status,requested_at,processed_at').eq('hero_id', id).order('requested_at', { ascending: false }).limit(50),
  ]);
  return { wallets, balances: checked(balances), ledger: checked(ledger) as Ledger[], payouts: checked(payouts) };
}
export const nextStatus: Record<string, { to: string; label: string }> = {
  assigned: { to: 'accepted', label: 'Accept assignment' },
  accepted: { to: 'en_route', label: 'Start travelling' },
  en_route: { to: 'arrived', label: 'Confirm arrival' },
  arrived: { to: 'started', label: 'Start task' },
  started: { to: 'in_progress', label: 'Continue task' },
};
export const activeStatuses = ['assigned', 'accepted', 'en_route', 'arrived', 'started', 'in_progress', 'proof_submitted', 'awaiting_confirmation'];

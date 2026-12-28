import { distanceKm } from '../hero/eligibility';
import type { Draft } from '../customer/draft';
import type { HelperRequirements } from '../customer/helperRequirements';
export type Role = 'customer' | 'hero';
type PriceEntry = { id: number; kind: 'offer' | 'question' | 'answer' | 'accept' | 'reject'; message?: string; amountPaise?: number };
type Pricing = { status: 'collecting' | 'pending' | 'offered' | 'question' | 'accepted' | 'rejected'; version: number; entries: PriceEntry[] };
export type Task = { timing?: Draft['timing']; scheduledFor?: string | null; instructions?: string | null;
  approval?: 'pending' | 'approved'; capturedPaise?: number; pricing?: Pricing; paymentMethod?: 'cash' | 'online'; points?:{latitude:number;longitude:number;label:string;googleMapsUrl?:string}[]; id: string; title: string; description: string; category: string; budget: number | null; helperRequirements?: HelperRequirements | undefined; createdAt: number; status: 'draft' | 'payment_pending' | 'requested' | 'accepted' | 'completed' | 'cancelled'; rejected: boolean; completedAt?: number; completionOtp?: { code: string; expiresAt: number; attempts: number } | undefined };
export type Message = { id: string; taskId: string; role: Role; text: string; at: number };
export type Demo = { version: 1; workBase?: Draft['points'][number]; reviewDraft?: Draft; online: boolean; tasks: Task[]; messages: Message[] };
export const emptyDemo = (): Demo => ({ version: 1, online: false, tasks: [], messages: [] });
type PriceAction =
  | { type: 'adminPrice'; id: string; version: number; amountPaise: number | null; message?: string }
  | { type: 'respondPrice'; id: string; entryId: number; response: 'accept' | 'reject' | 'question' | 'answer'; message?: string };

function submitManualPricing(task: Task): Task {
  if (task.status !== 'draft' || task.pricing?.status !== 'collecting') throw Error('A collecting draft is required.');
  return { ...task, pricing: { ...task.pricing, status: 'pending', version: task.pricing.version + 1 } };
}

function priceTask(task: Task, action: PriceAction): Task {
  const pricing = task.pricing;
  if (!pricing || task.status !== 'draft') throw Error('Task unavailable for pricing.');
  const latest = pricing.entries.at(-1);
  const id = (latest?.id ?? 0) + 1;
  const message = action.message?.trim() || '';
  let entry: PriceEntry;
  let status: Pricing['status'];
  if (action.type === 'adminPrice') {
    if (pricing.version !== action.version || !['pending', 'offered', 'question', 'rejected'].includes(pricing.status)) throw Error('Price review has changed.');
    const amount = action.amountPaise;
    if (amount !== null && (!Number.isSafeInteger(amount) || amount < (task.paymentMethod === 'online' ? 1 : 5000))) throw Error('Invalid sample price.');
    entry = amount === null ? { id, kind: 'question', message } : { id, kind: 'offer', amountPaise: amount, message };
    status = amount === null ? 'question' : 'offered';
  } else {
    if (!latest || latest.id !== action.entryId || !(pricing.status === 'offered' && action.response !== 'answer' || pricing.status === 'question' && action.response === 'answer')) throw Error('Response does not match current pricing entry.');
    entry = { id, kind: action.response, message };
    status = action.response === 'accept' ? 'accepted' : action.response === 'reject' ? 'rejected' : 'pending';
  }
  if (message.length > 2000 || (['question', 'answer'].includes(entry.kind) && !message)) throw Error('Enter a pricing message of up to 2000 characters.');
  return { ...task, pricing: { status, entries: [...pricing.entries, entry], version: pricing.version + 1 },
    ...(status === 'accepted' ? { status: task.approval === 'pending' ? 'draft' : task.paymentMethod === 'online' ? 'payment_pending' : 'requested', budget: latest!.amountPaise! / 100 } : {}) };
}

export const demoWorkBase = { latitude: 11.0168, longitude: 76.9558 };
export function heroVisible(task: Task, online: boolean, workBase = demoWorkBase) {
  if (task.approval === 'pending') return false;
  if (task.approval !== 'approved' && task.pricing && task.pricing.status !== 'accepted') return false;
  if (task.status === 'accepted' || task.status === 'completed') return true;
  if (task.rejected || task.status !== 'requested') return false;
  if (task.approval === 'approved') return true;
  const origin = task.points?.[0] ?? demoWorkBase; // Older sample tasks use the demo neighbourhood.
  return distanceKm(workBase, origin) <= 10;
}

export type Action = PriceAction | { type: 'requestCompletion'; id: string; code: string; at: number } | { type: 'verifyCompletion'; id: string; code: string; at: number } | { type: 'approve'; id: string } | { type: 'setWorkBase'; point: Draft['points'][number] } | { type: 'saveReview'; draft: Draft } | { type: 'confirmPayment'; id: string; amountPaise: number } | {type:'samples'} | { type: 'online'; value: boolean } | { type: 'create'; task: Task } | { type: 'accept' | 'decline' | 'complete' | 'cancel'; id: string; at: number } | { type: 'message'; message: Message } | { type: 'reset' };
export function updateDemo(state: Demo, action: Action): Demo {
  if (action.type === 'samples') return sampleDemo();
  if (action.type === 'reset') return emptyDemo();
  if (action.type === 'online') return { ...state, online: action.value };
  if (action.type === 'setWorkBase') return { ...state, workBase: action.point };
  if (action.type === 'saveReview') return { ...state, reviewDraft: action.draft };
  if (action.type === 'create') {
    if (action.task.timing === 'scheduled' && !(Date.parse(action.task.scheduledFor ?? '') > Date.now())) throw Error('Choose a future scheduled time.');
    if (!action.task.points?.length) throw Error('Choose a task location.');
    if (!action.task.title.trim() || (action.task.budget !== null && (!Number.isFinite(action.task.budget) || action.task.budget <= 0)) || state.tasks.some(t => t.id === action.task.id)) throw Error('Enter a task title and a positive budget or leave the budget blank.');
    const next = { ...state };
    if (next.reviewDraft?.key === action.task.id) delete next.reviewDraft;
    return { ...next, tasks: [submitManualPricing({ ...action.task, paymentMethod: 'cash', approval: 'pending', status: 'draft', pricing: { status: 'collecting', version: 1, entries: [] } }), ...state.tasks] };
  }
  if (action.type === 'message') {
    const task = state.tasks.find(t => t.id === action.message.taskId);
    if (!task || !['accepted', 'completed'].includes(task.status) || !action.message.text.trim()) throw Error('Accept this task before starting a conversation.');
    return { ...state, messages: [...state.messages, { ...action.message, text: action.message.text.trim().slice(0, 2000) }] };
  }
  const task = state.tasks.find(t => t.id === action.id);
  if (!task) throw Error('This demo task is no longer available.');
  if (action.type === 'requestCompletion') {
    if (task.status !== 'accepted' || !/^\d{6}$/.test(action.code)) throw Error('Completion verification requires an accepted demo task.');
    if (task.completionOtp && task.completionOtp.expiresAt > action.at) return state;
    return { ...state, tasks: state.tasks.map(t => t.id === task.id ? { ...t, completionOtp: { code: action.code, expiresAt: action.at + 600000, attempts: 0 } } : t) };
  }
  if (action.type === 'verifyCompletion') {
    if (task.status !== 'accepted' || !task.completionOtp || task.completionOtp.expiresAt <= action.at || task.completionOtp.attempts >= 5) throw Error('Request a new demo completion code.');
    const valid = task.completionOtp.code === action.code;
    return { ...state, tasks: state.tasks.map(t => t.id !== task.id ? t : valid ? { ...t, status: 'completed', completedAt: action.at, completionOtp: undefined } : { ...t, completionOtp: { ...task.completionOtp!, attempts: task.completionOtp!.attempts + 1 } }) };
  }
  if (action.type === 'approve') {
    if (task.approval !== 'pending' || task.status !== 'draft') throw Error('Only a pending task can be approved.');
    return { ...state, tasks: state.tasks.map(t => t.id === task.id ? { ...t, approval: 'approved', status: 'requested', ...(t.pricing ? { pricing: { ...t.pricing, status: 'accepted' as const } } : {}) } : t) };
  }
  if (action.type === 'confirmPayment') {
    const amount = task.pricing?.entries.filter(entry => entry.kind === 'offer').at(-1)?.amountPaise;
    if (task.paymentMethod !== 'online' || task.pricing?.status !== 'accepted' || task.status !== 'payment_pending'
      || !amount || amount !== action.amountPaise) throw Error('Confirm the accepted price before release.');
    return { ...state, tasks: state.tasks.map(t => t.id === task.id ? { ...t, capturedPaise: amount, status: 'requested' } : t) };
  }
  if (action.type === 'adminPrice' || action.type === 'respondPrice') {
    const updated = priceTask(task, action);
    return { ...state, tasks: state.tasks.map(t => t.id === task.id ? updated : t) };
  }
  if (action.type === 'accept' && (!state.online || !heroVisible(task, state.online, state.workBase) || task.status !== 'requested' || task.rejected)) throw Error('Go online and choose an available request.');
  if (action.type === 'complete') throw Error('Only an accepted task verified with the customer completion code can be completed.');
  if (action.type === 'cancel' && !['requested', 'accepted'].includes(task.status)) throw Error('This task is already closed.');
  if (action.type === 'decline' && (!heroVisible(task, state.online, state.workBase) || task.status !== 'requested')) throw Error('Only a pending request can be declined.');
  return { ...state, tasks: state.tasks.map(t => t.id !== action.id ? t : action.type === 'decline' ? { ...t, rejected: true } : { ...t, status: action.type === 'accept' ? 'accepted' : action.type === 'complete' ? 'completed' : 'cancelled', ...(action.type === 'complete' ? { completedAt: action.at } : {}) }) };
}
export function activity(state: Demo, days: number, now = Date.now()) {
  const start = new Date(now); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - days + 1);
  const tasks = state.tasks.filter(t => t.createdAt >= start.getTime() && t.createdAt <= now);
  const bucketSize = days === 7 ? 1 : 7;
  const buckets = Array.from({ length: Math.ceil(days / bucketSize) }, (_, i) => {
    const from = new Date(start); from.setDate(from.getDate() + i * bucketSize);
    const to = new Date(from); to.setDate(to.getDate() + bucketSize);
    const items = tasks.filter(t => t.createdAt >= from.getTime() && t.createdAt < to.getTime());
    return { from: from.getTime(), count: items.length, tasks: items };
  });
  return { tasks, buckets, completed: tasks.filter(t => t.status === 'completed').length, active: tasks.filter(t => t.status === 'accepted').length, earnings: tasks.filter(t => t.status === 'completed').reduce((sum, t) => sum + (t.budget ?? 0), 0) };
}

/** Explicit sample content, used only by the public demo routes. */
export function sampleDemo(now = Date.now()): Demo {
  return {version:1,online:false,tasks:[
    {id:'sample-shopping',title:'Pick up groceries',description:'Collect vegetables and milk from the neighbourhood store. Deliver to RS Puram, Coimbatore.',category:'Shopping',budget:250,createdAt:now-3600000,status:'requested',rejected:false},
    {id:'sample-parcel',title:'Deliver a small parcel',description:'A document parcel from Saibaba Colony to Gandhipuram.',category:'Pickup & drop',budget:180,createdAt:now-7200000,status:'accepted',rejected:false},
    {id:'sample-home',title:'Help organise the kitchen',description:'Two hours of help arranging kitchen shelves in Peelamedu.',category:'Home help',budget:400,createdAt:now-86400000,status:'completed',completedAt:now-82800000,rejected:false}
  ],messages:[
    {id:'sample-message-1',taskId:'sample-parcel',role:'customer',text:'Hi! The parcel is ready at the reception.',at:now-1800000},
    {id:'sample-message-2',taskId:'sample-parcel',role:'hero',text:'Thank you. I’ll collect it shortly.',at:now-1700000}
  ]};
}

/** Event timestamps are created by the demo data layer, never during screen rendering. */
export function demoMessageAction(taskId:string,role:Role,text:string,at=Date.now()):Action {
  return {type:'message',message:{id:`demo-message-${at}`,taskId,role,text,at}};
}

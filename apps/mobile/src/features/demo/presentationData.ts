import { serializeHelperRequirements } from '../customer/helperRequirements';
import type { Category, Task as CustomerTask } from '../customer/live';
import type { Task as HeroTask } from '../hero/live';
import type { Task } from './model';
export const demoCategories:Category[]=[
 ['pickup','Pickup & Drop','Parcels, keys and documents'],['shopping','Shopping & Drop','Groceries and essentials, taken care of'],['assistant','Personal Assistant','A helping hand for your day'],['custom','Custom Task','Tell us what you need'],['cleaning','Home Cleaning','A fresh start for your home'],['plumbing','Plumbing','Help with leaks and fittings'],['electrician','Electrician','Everyday electrical repairs'],['beauty','Beauty & Grooming','Personal care, close to home'],
].map(([slug,name,description])=>({id:slug!,slug:slug!,name:{en:name!},description:{en:description!}}));
export function customerTask(task:Task):CustomerTask & {scheduled_for:string|null} {
 return {approval_status:task.approval??null,approval_requested_at:task.approval ? new Date(task.createdAt).toISOString() : null,id:task.id,task_number:`TK-${task.id.replace('sample-','').toUpperCase().slice(-8)}`,title:task.title,description:task.description,status:task.status==='accepted'?'in_progress':task.status,payment_method:task.paymentMethod ?? 'cash',timing:task.timing ?? 'asap',scheduled_for:task.scheduledFor ?? null,booking_mode:task.pricing ? 'instant' : 'quote',pricing_status:task.pricing?.status ?? 'legacy',version:task.pricing?.version ?? 1,assigned_hero_id:['accepted','completed'].includes(task.status)?'demo-hero':null,idempotency_key:task.id,created_at:new Date(task.createdAt).toISOString(),task_stops:(task.points?.length?task.points:[{latitude:11.0168,longitude:76.9558,label:'RS Puram, Coimbatore',googleMapsUrl:'https://www.google.com/maps?q=11.0168,76.9558'}]).map((point,i)=>({id:`${task.id}-stop-${i}`,sequence_no:i,kind:'task',latitude:point.latitude,longitude:point.longitude,address_snapshot:{label:point.label,...(point.googleMapsUrl?{google_maps_url:point.googleMapsUrl}:{})}}))};
}
export function heroTask(task:Task):HeroTask {
 const t=customerTask(task);
 const requirements = task.helperRequirements;
 return {...t,instructions:requirements ? serializeHelperRequirements(requirements,task.instructions) : task.instructions ?? null,estimated_duration_minutes:requirements?.durationCount == null ? null : Math.round(requirements.durationCount * (requirements.durationUnit === 'days' ? 1440 : 60)),purchase_budget_paise:0,customer_budget_paise:task.budget === null ? null : Math.round(task.budget*100),cash_reconciliation_status:task.paymentMethod==='online' || task.status==='draft'?'not_applicable':'expected',...(task.capturedPaise ? {task_payment:{id:task.id,status:'captured',amount_paise:task.capturedPaise,captured_paise:task.capturedPaise,refunded_paise:0,created_at:t.created_at}} : {}),expires_at:null,categories:{name:{en:task.category},required_proofs:[]},task_stops:t.task_stops.map(stop=>({...stop,instructions:null}))};
}
export function loaded<T>(data:T){return{data,loading:false,error:'',refresh:async()=>{}};}

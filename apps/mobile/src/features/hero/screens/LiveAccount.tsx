import { HeroCompletionCode } from './HeroCompletionCode';
import type { ReactNode } from 'react';
import { useCallback, useRef, useState } from 'react';
import { Text, View, Image, Platform, Linking } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { requireSupabase } from '../../../lib/supabase';
import { publicAccountEmail } from '../../../lib/email';
import { useAuth } from '../../../lib/auth';
import { Button, Card, Header, InfoRow, Pill, Screen, SectionTitle } from '../components/HeroUI';
import { ActionError, Field, LoadState, Notice, ui, useAction, useLive } from '../components/LiveUI';
import { account, checked, createTicket, finance, identity, taskById, tickets, transition, updateHeroProfile, type Checklist, type Proof } from '../live';
import { go, type LiveProps } from './LiveTasks';
import { ProfilePhotoEditor } from '../../profile/ProfilePhotoEditor';
import { TaskChatScreen } from '../../chat/TaskChatScreen';

export function LiveProfile({ onBack }: LiveProps) {
  const state = useLive(account);
  const { session, signOut } = useAuth();
  const logout = useAction();
  return <HeroProfileView data={state.loading?null:state.data} email={publicAccountEmail(session?.user.email)??state.data?.profile.phone??'Phone sign-in'} onBack={onBack} navigate={go} busy={logout.busy} error={logout.error} onLogout={()=>void logout.run(signOut)} loadState={<LoadState {...state}/>}
    photoEditor={state.data?<ProfilePhotoEditor owner={state.data.profile.id} name={state.data.profile.full_name} path={state.data.profile.avatar_path} onSaved={()=>state.reload(true)}/>:null}
    bioEditor={state.data?<BioEditor key={state.data.hero.bio??''} bio={state.data.hero.bio} reload={state.reload}/>:null}/>;
}
export function HeroProfileView({data,email,onBack,navigate,busy=false,error='',onLogout,loadState,photoEditor,bioEditor}:{data:Awaited<ReturnType<typeof account>>|null;email:string;onBack?:(()=>void)|undefined;navigate:(screen:string)=>void;busy?:boolean;error?:string;onLogout:()=>void;loadState?:ReactNode;photoEditor?:ReactNode;bioEditor?:ReactNode}) {
  return <Screen><Header title="Your profile" onBack={onBack} />{loadState}{data && true && <>{photoEditor}<Card><Text style={ui.title}>{data.profile.full_name}</Text><Text style={ui.copy}>{data.hero.bio ?? 'No bio added yet.'}</Text><InfoRow label="Email" value={email} /><InfoRow label="Account" value={data.profile.status} /><InfoRow label="KYC" value={data.hero.kyc_status.replaceAll('_', ' ')} /><InfoRow label="Completed tasks" value={String(data.hero.completed_tasks)} /><InfoRow label="Rating" value={data.hero.rating_count ? `${data.hero.rating_average} · ${data.hero.rating_count} ratings` : 'No ratings yet'} /><InfoRow label="Member since" value={new Date(data.profile.created_at).toLocaleDateString('en-IN')} /></Card>{bioEditor}{['settings', 'business', 'availability', 'kyc', 'support', 'legal'].map(screen => <Button key={screen} label={screen === 'settings' ? 'Account & sign out' : screen === 'business' ? 'Business profile' : screen === 'kyc' ? 'Identity & KYC (optional)' : screen.charAt(0).toUpperCase() + screen.slice(1)} variant="secondary" onPress={()=>navigate(screen)} />)}<ActionError error={error} /><Button label={busy ? 'Signing out…' : 'Sign out'} disabled={busy} variant="secondary" onPress={onLogout} /></>}</Screen>;
}
function BioEditor({ bio, reload }: { bio: string | null; reload: () => Promise<void> }) {
  const [draft, setDraft] = useState(bio ?? '');
  const action = useAction();
  return <Card><Text style={ui.title}>About your work</Text><Text style={ui.copy}>Introduce your skills to customers. Do not include private contact or payment details.</Text><Field value={draft} onChange={setDraft} placeholder="Your work experience and skills" multiline maxLength={500} /><Text style={ui.copy}>{draft.length}/500 characters</Text><ActionError error={action.error} /><Button disabled={action.busy || draft.trim() === (bio ?? '')} label={action.busy ? 'Saving…' : 'Save profile'} onPress={() => void action.run(async () => { await updateHeroProfile({ bio: draft.trim() || null }); await reload(); })} /></Card>;
}
function amount(paise: number, currency: string) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency }).format(paise / 100);
}
export function LiveFinance({ onBack, mode }: LiveProps & { mode: 'wallet' | 'earnings' }) {
  const state = useLive(finance);
  const currencyByWallet = new Map(state.data?.wallets.map(wallet => [wallet.id, wallet.currency] as const) ?? []);
  return <Screen><Header title={mode === 'wallet' ? 'Wallet' : 'Earnings'} eyebrow="Recorded financial activity" onBack={onBack} /><LoadState {...state} />{state.data && !state.loading && <>
    <Notice title={mode === 'wallet' ? 'Recorded balances' : 'Recorded earnings'}>Only settled ledger entries appear here. A customer cash offer or a completed task is not proof of a payable balance.</Notice>
    {!state.data.wallets.length ? <Notice title="No wallet yet">Your account has no wallet record. No earnings or balance can be displayed.</Notice> : <>{state.data.wallets.map(wallet => <Card key={wallet.id}><Text style={ui.title}>{wallet.currency} wallet</Text>{state.data!.balances.filter(b => b.wallet_id === wallet.id).map(b => <InfoRow key={b.bucket} label={b.bucket.replaceAll('_', ' ')} value={amount(Number(b.balance_paise), wallet.currency)} />)}{!state.data!.balances.some(b => b.wallet_id === wallet.id) && <Text style={ui.copy}>No ledger balance recorded yet.</Text>}</Card>)}<SectionTitle title="Recent ledger entries" />{state.data.ledger.length ? state.data.ledger.map(entry => <Card key={entry.id}><Text style={ui.title}>{entry.description ?? entry.reason.replaceAll('_', ' ')}</Text><InfoRow label={`${entry.direction} · ${entry.bucket.replaceAll('_', ' ')}`} value={`${entry.direction === 'debit' ? '−' : '+'}${amount(Number(entry.amount_paise), currencyByWallet.get(entry.wallet_id) ?? 'INR')}`} /><Text style={ui.copy}>{new Date(entry.created_at).toLocaleString('en-IN')}</Text></Card>) : <Notice title="No financial activity">There are no recorded ledger entries for your wallet.</Notice>}</>}
    <Notice title="Withdrawals unavailable">Withdrawal requests and bank account management are not available in this app. Contact support for help with recorded payments.</Notice><SectionTitle title="Recorded payouts" />{state.data.payouts.length ? state.data.payouts.map(p => <Card key={p.id}><InfoRow label={p.status.replaceAll('_', ' ')} value={amount(Number(p.amount_paise), currencyByWallet.get(p.wallet_id) ?? 'INR')} /><Text style={ui.copy}>Requested {new Date(p.requested_at).toLocaleString('en-IN')}{p.processed_at ? ` · Processed ${new Date(p.processed_at).toLocaleString('en-IN')}` : ''}</Text></Card>) : <Notice title="No payouts recorded">No payout requests have been recorded for your account.</Notice>}<Button label="Refresh financial activity" variant="secondary" onPress={() => void state.reload()} /><Button label="Payment support" variant="secondary" onPress={() => go('support')} />
  </>}</Screen>;
}
export function LiveIncentives({ onBack }: LiveProps) {
  return <Screen><Header title="Incentives" onBack={onBack} /><Notice title="Incentives unavailable">The platform has no published incentive programme connected to this app. Bonus offers and progress cannot be displayed.</Notice><Button label="Contact support" variant="secondary" onPress={() => go('support')} /></Screen>;
}
export function LiveSupport({ onBack, taskId }: LiveProps) {
  const state = useLive(useCallback(() => tickets(), [])); const action = useAction();
  const [subject, setSubject] = useState(''); const [description, setDescription] = useState(''); const [submitted, setSubmitted] = useState('');
  return <Screen><Header title="Help & support" onBack={onBack} /><Button label="Read the TaskHero guide" variant="secondary" onPress={() => void action.run(async () => { await Linking.openURL('https://taskro-admin.vercel.app/docs/taskhero'); })}/><Notice title="Support requests">Submit an issue for the support team. Support chat and phone service are not connected in this app. For immediate danger, contact local emergency services.</Notice><Card><View style={ui.stack}><Text style={ui.title}>New support request</Text>{taskId && <Text style={ui.copy}>Linked to task {taskId}</Text>}<Field value={subject} onChange={setSubject} placeholder="Subject" /><Field value={description} onChange={setDescription} placeholder="Describe what happened" multiline /><ActionError error={action.error} />{submitted && <Text style={ui.copy}>Request submitted: {submitted}</Text>}<Button disabled={action.busy || subject.trim().length < 3 || description.trim().length < 10} label={action.busy ? 'Submitting…' : 'Submit request'} onPress={() => void action.run(async () => { const result = await createTicket(subject.trim(), description.trim(), 'hero_support', taskId); setSubmitted(result.id); setSubject(''); setDescription(''); await state.reload(); })} /></View></Card><SectionTitle title="Your requests" /><LoadState {...state} />{state.data && !state.loading && (state.data.length ? state.data.map(t => <Card key={t.id}><Pill label={t.status} /><Text style={ui.title}>{t.subject}</Text><Text style={ui.copy}>{t.description}</Text><Text style={ui.copy}>{new Date(t.created_at).toLocaleString()}</Text></Card>) : <Notice title="No support requests">Your submitted requests will appear here.</Notice>)}</Screen>;
}
export function LiveChat({ onBack, taskId }: LiveProps) {
  return <ChatContent key={taskId ?? 'inbox'} onBack={onBack} taskId={taskId} />;
}
function ChatContent({ onBack, taskId }: LiveProps) {
  return <TaskChatScreen role="hero" taskId={taskId} onBack={onBack} />;
}

function uuid() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, char => { const n = Math.floor(Math.random() * 16); return (char === 'x' ? n : (n & 3) | 8).toString(16); });
}
type Upload = { path: string; bucket: string; mime_type: string; size_bytes: number; width: number; height: number; uploaded_at: string };
function imageBytes(base64: string) {
  const binary = atob(base64); const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}
function useUpload(bucket: 'kyc' | 'proofs', taskId?: string) {
  const [asset, setAsset] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const uploaded = useRef<Upload | null>(null);
  const pick = async () => {
    if (Platform.OS !== 'web') { const permission = await ImagePicker.requestMediaLibraryPermissionsAsync(); if (!permission.granted) throw new Error('Photo library permission is required to select a document.'); }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], base64: true, quality: 0.9 });
    if (!result.canceled && result.assets[0]) { setAsset(result.assets[0]); uploaded.current = null; }
  };
  const upload = async () => {
    if (uploaded.current) return uploaded.current;
    if (!asset?.base64) throw new Error('Select a readable document image first.');
    const bytes = imageBytes(asset.base64);
    if (!bytes.length || bytes.length > (bucket === 'kyc' ? 10485760 : 26214400)) throw new Error('The selected file is empty or exceeds the upload size limit.');
    const jpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    const png = bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
    const webp = bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50;
    if (!jpeg && !png && !(bucket === 'proofs' && webp)) throw new Error('Please select a JPEG or PNG image supported by private document Storage.');
    const mime = png ? 'image/png' : jpeg ? 'image/jpeg' : 'image/webp';
    const extension = png ? 'png' : jpeg ? 'jpg' : 'webp';
    const id = await identity();
    const path = `${id}/${taskId ? `${taskId}/` : ''}${uuid()}.${extension}`;
    checked(await requireSupabase().storage.from(bucket).upload(path, bytes.buffer, { contentType: mime, upsert: false }));
    uploaded.current = { path, bucket, mime_type: mime, size_bytes: bytes.length, width: asset.width, height: asset.height, uploaded_at: new Date().toISOString() };
    return uploaded.current;
  };
  const clear = () => { setAsset(null); uploaded.current = null; };
  return { asset, pick, upload, clear };
}
export function LiveKyc({ onBack }: LiveProps) {
  const state = useLive(useCallback(async () => ({ ...await account(), requests: await tickets('kyc') }), []));
  const action = useAction(); const upload = useUpload('kyc');
  const [kind, setKind] = useState('government_id'); const [reference, setReference] = useState(''); const [submitted, setSubmitted] = useState('');
  return <Screen><Header title="Identity & KYC" onBack={onBack} /><Button label="Continue without KYC" variant="secondary" onPress={() => go('settings')} /><LoadState {...state} />{state.data && !state.loading && <><Card><InfoRow label="Verification status" value={state.data.hero.kyc_status.replaceAll('_', ' ')} /><Text style={ui.copy}>Verification is optional. You can go online, receive work and bid without Aadhaar or PAN. Only an administrator can award a verified badge after reviewing a submitted document.</Text></Card><Notice title="Verify when you choose">If you want a verified badge, select a readable document image. It is uploaded to private KYC Storage and submitted for admin review. Do not enter a full Aadhaar or PAN number in the label.</Notice><View style={ui.row}>{['government_id', 'pan', 'address_proof'].map(type => <View key={type} style={{ flex: 1 }}><Button compact variant={kind === type ? 'primary' : 'secondary'} label={type.replaceAll('_', ' ')} disabled={action.busy} onPress={() => setKind(type)} /></View>)}</View><Field value={reference} onChange={setReference} placeholder="Document label or last four digits (optional)" /><Button label={upload.asset ? 'Replace document image' : 'Select document image'} variant="secondary" disabled={action.busy} onPress={() => void action.run(upload.pick)} />{upload.asset && <Image source={{ uri: upload.asset.uri }} style={{ height: 180, borderRadius: 16 }} resizeMode="contain" />}<ActionError error={action.error} />{submitted && <Text style={ui.copy}>Submitted for admin review. Request: {submitted}</Text>}<Button disabled={action.busy || !upload.asset} label={action.busy ? 'Submitting…' : 'Submit document for review'} onPress={() => void action.run(async () => { const document = await upload.upload(); const ticket = await createTicket(`KYC review: ${kind}`, JSON.stringify({ document_type: kind, label: reference.trim().slice(0, 100), document }), 'kyc'); setSubmitted(ticket.id); upload.clear(); setReference(''); await state.reload(); })} /><SectionTitle title="Your KYC submissions" />{state.data.requests.length ? state.data.requests.map(t => <Card key={t.id}><Text style={ui.title}>{t.subject}</Text><Pill label={t.status} /><Text style={ui.copy}>{new Date(t.created_at).toLocaleString()}</Text></Card>) : <Notice title="No submitted documents">Your document review requests will appear here after submission.</Notice>}</>}</Screen>;
}
export function LiveProof({ onBack, taskId }: LiveProps) {
  return <ProofContent key={taskId ?? 'missing-task'} onBack={onBack} taskId={taskId} />;
}
function ProofContent({ onBack, taskId }: LiveProps) {
  const load = useCallback(async () => {
    if (!taskId) throw new Error('Open completion proof from an assigned task.');
    const owner = await account(); const task = await taskById(taskId);
    if (task.assigned_hero_id !== owner.profile.id) throw new Error('Only the assigned TaskHero can submit proof.');
    const client = requireSupabase();
    const [proofs, checklist] = await Promise.all([
      client.from('task_proofs').select('id,kind,note,storage_path,submitted_by,created_at').eq('task_id', taskId).order('created_at'),
      client.from('task_checklist_items').select('id,title,is_required,completed_at,proof_required,proof_kind').eq('task_id', taskId).order('sequence_no'),
    ]);
    return { ...owner, task, proofs: checked(proofs) as Proof[], checklist: checked(checklist) as Checklist[] };
  }, [taskId]);
  const state = useLive(load, { pollMs: 15000, events: true, ...(taskId ? { taskId } : {}) }); const action = useAction(); const upload = useUpload('proofs', taskId);
  const [kind, setKind] = useState('completion'); const [note, setNote] = useState('');
  const proofId = useRef<string | null>(null);
  const task = state.data?.task;
  const required = [...new Set([...(task?.categories?.required_proofs ?? []), ...(state.data?.checklist.filter(item => item.proof_required).map(item => item.proof_kind).filter((value): value is string => !!value) ?? [])])];
  const missing = required.filter(k => !state.data?.proofs.some(p => p.kind === k && !!p.storage_path));
  const unfinished = state.data?.checklist.some(item => item.is_required && !item.completed_at) ?? false;
  const editable = !!task && ['started', 'in_progress'].includes(task.status);
  const hasUploadedProof = state.data?.proofs.some(p => !!p.storage_path && p.submitted_by === state.data?.profile.id) ?? false;
  return <Screen><Header title="Completion proof" eyebrow={task?.task_number} onBack={onBack} /><LoadState {...state} /><ActionError error={action.error} />{state.data && !state.loading && <><Notice title="Actual evidence required">Upload a task photo or receipt. After submitting proof, ask the customer for their in-app completion code. Verifying that code completes the task; it does not release payment.</Notice><SectionTitle title="Checklist" />{state.data.checklist.map(item => <Card key={item.id}><Text style={ui.title}>{item.title}</Text><Pill label={item.completed_at ? 'Completed' : 'Pending'} />{item.is_required && <Text style={ui.copy}>Required</Text>}{editable && !item.completed_at && <Button label={action.busy ? 'Saving…' : 'Mark complete'} disabled={action.busy} onPress={() => void action.run(async () => { const response = await requireSupabase().rpc('complete_task_checklist_item', { p_item_id: item.id }); if (response.error) throw new Error(response.error.message); await state.reload(); })} />}</Card>)}{unfinished && <Notice title="Checklist pending">Complete required items before submitting proof.</Notice>}<Text style={ui.copy}>Required proof: {required.length ? required.join(', ') : 'No category requirements recorded'}</Text><SectionTitle title="Submitted evidence" />{state.data.proofs.map(p => <Card key={p.id}><Pill label={p.kind} /><Text style={ui.copy}>{p.note ?? 'Uploaded evidence'} · {new Date(p.created_at).toLocaleString()}</Text></Card>)}{!state.data.proofs.length && <Notice title="No evidence yet">Uploaded proof will be recorded against this task.</Notice>}{editable && <><View style={ui.stack}>{['completion', 'delivery', 'receipt', 'pickup', 'start', 'during', 'document', 'before_photo', 'after_photo'].map(type => <Button key={type} compact variant={kind === type ? 'primary' : 'secondary'} disabled={action.busy} label={type.replaceAll('_', ' ')} onPress={() => { setKind(type); proofId.current = null; }} />)}</View><Field value={note} onChange={setNote} placeholder="Evidence note (optional)" multiline /><Button disabled={action.busy} label="Select evidence image" variant="secondary" onPress={() => void action.run(async () => { await upload.pick(); proofId.current = null; })} />{upload.asset && <Image source={{ uri: upload.asset.uri }} style={{ height: 180 }} resizeMode="contain" />}<Button disabled={action.busy || !upload.asset} label={action.busy ? 'Saving…' : 'Save proof'} onPress={() => void action.run(async () => {
      const document = await upload.upload();
      proofId.current ??= uuid();
      const result = await requireSupabase().from('task_proofs').insert({ id: proofId.current, task_id: taskId, submitted_by: state.data!.profile.id, kind, storage_path: document.path, note: note.trim() || null, captured_at: document.uploaded_at, metadata: { ...document, source: 'photo_library', timestamp_kind: 'upload_time' } });
      if (result.error && result.error.code !== '23505') throw new Error(result.error.message);
      upload.clear(); proofId.current = null; setNote(''); await state.reload();
    })} /></>}{missing.length > 0 && <Text style={ui.copy}>Missing required evidence: {missing.join(', ')}</Text>}<Button disabled={action.busy || task?.status !== 'in_progress' || unfinished || missing.length > 0 || !hasUploadedProof} label={action.busy ? 'Updating…' : 'Submit task proof for confirmation'} onPress={() => void action.run(async () => { try { await transition(state.data!.task, 'proof_submitted'); } finally { await state.reload(); } })} /><HeroCompletionCode taskId={taskId!} taskStatus={state.data.task.status} taskVersion={state.data.task.version} onVerified={state.reload} /><Button label="Task support" variant="secondary" onPress={() => go('support', taskId)} /></>}</Screen>;
}

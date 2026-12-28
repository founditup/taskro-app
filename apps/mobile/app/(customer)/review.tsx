import { goBackOrReplace } from '../../src/lib/useSafeBack';
import { Ionicons } from '@expo/vector-icons';
import { useCallback, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Body, Button, Card, Header, Screen } from '../../src/features/customer/ui';
import { useLive, LoadState, money } from '../../src/features/customer/live';
import { formatHelperRequirements } from '../../src/features/customer/helperRequirements';
import { loadDraft, saveDraft, submitDraft, type Draft } from '../../src/features/customer/draft';
import { MediaPlayer } from '../../src/features/hero/quoteMedia';
import { MapplsMap } from '../../src/features/maps';
import { colors, font } from '../../src/features/customer/theme';
import { draftMedia, clearTaskMedia, mediaFileAvailable, pickTaskMedia, uploadTaskMedia } from '../../src/features/customer/taskMedia';
export default function Review() {
    const { draft: key } = useLocalSearchParams<{
        draft?: string;
    }>();
    const result = useLive(useCallback(async () => { if (!key)
        throw new Error('No draft selected. Create a task first.'); return loadDraft(key); }, [key]));
    const [busy, setBusy] = useState(false), [error, setError] = useState('');
    const [submittedId, setSubmittedId] = useState<string>();
    const [submitted, setSubmitted] = useState(false);
    const submitting = useRef(false);
    const draft = result.data;
    const confirm = async () => { if (!draft || busy || submitting.current)
        return; submitting.current = true; setBusy(true); setError(''); let id = submittedId; try {
        id = id ?? await submitDraft(draft, taskId => uploadTaskMedia(draft, taskId));
        setSubmittedId(id);
        if (draftMedia(draft).length) await uploadTaskMedia(draft, id);
        setSubmitted(true);
    }
    catch (e) {
        setError(`${id ? 'Task submitted, but attachment needs attention: ' : ''}${e instanceof Error ? e.message : 'Unable to submit task.'}`);
    }
    finally {
        submitting.current = false;
        setBusy(false);
    } };
    const taskId = submittedId;
    const replaceMedia = async (mediaId: string) => { if (!draft || busy) return; setBusy(true); setError(''); try {
        const picked = await pickTaskMedia();
        if (picked) {
            const previous = draftMedia(draft).find(item => item.id === mediaId);
            if (previous?.purpose && picked.kind !== 'audio') throw new Error('Choose an audio file for this recording.');
            const replacement = previous?.purpose ? { ...picked, purpose: previous.purpose, name: previous.name } : picked;
            // Remove any staged object before replacing its metadata.
            const next = { ...draft };
            await clearTaskMedia(next, mediaId);
            if (previous?.purpose) next.recordings = [...(next.recordings ?? []), replacement];
            else next.media = replacement;
            await saveDraft(next); await result.refresh();
        }
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to select attachment.'); }
    finally { setBusy(false); } };
    const clearMedia = async (mediaId: string) => { if (!draft || busy) return; setBusy(true); setError(''); try {
        await clearTaskMedia({ ...draft }, mediaId); await result.refresh();
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to clear attachment.'); }
    finally { setBusy(false); } };
    if (submitted && submittedId) return <Screen><Header title="Task submitted"/><Card><Ionicons name="checkmark-circle" size={64} color={colors.green}/><Text style={styles.section}>Sent to admin for approval</Text><Body>Your task and locations have been sent. TaskHeroes will be notified when admin approves your request.</Body></Card><Button label="Track task" onPress={()=>router.replace({pathname:'/(customer)/track',params:{id:submittedId}})}/></Screen>;
    return <ReviewTaskView result={result} busy={busy} error={error} taskId={taskId} onConfirm={()=>void confirm()} replaceMedia={id=>void replaceMedia(id)} clearMedia={id=>void clearMedia(id)} onViewTask={id=>router.replace({pathname:'/(customer)/track',params:{id}})} onBack={()=>goBackOrReplace(router,'/(customer)/create')}/>;
}
export function ReviewTaskView({result,busy=false,error='',taskId,onConfirm,replaceMedia,clearMedia,onViewTask,onBack}:{result:{data:Draft|null|undefined;loading:boolean;error:string;refresh:()=>Promise<void>};busy?:boolean;error?:string;taskId?:string|undefined;onConfirm:()=>void;replaceMedia:(id:string)=>void;clearMedia:(id:string)=>void;onViewTask:(id:string)=>void;onBack:()=>void}) {
 const draft=result.data;const online=draft?.paymentMethod==='online';const adminReview=draft?.pricingMode==='admin_review';const quoted=draft?.bookingMode==='quote';
    return <Screen><Header onBack={onBack} title="Review your task" subtitle="Check everything looks right"/><LoadState {...result} onRetry={result.refresh}/>{draft && !result.error && <><Card><Text style={styles.eyebrow}>{draft.categoryName}</Text><Text style={styles.title}>{draft.title}</Text><Body>{draft.description}</Body>{draft.helperRequirements && <Body>{formatHelperRequirements(draft.helperRequirements)}</Body>}{draft.instructions?.trim() && <Body>Instructions · {draft.instructions.trim()}</Body>}<Text style={styles.meta}>{draft.scheduledFor ? new Date(draft.scheduledFor).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' IST' : 'As soon as possible'}</Text></Card><Card><Text style={styles.section}>Confirm your locations</Text><MapplsMap points={draft.points} height={240}/>{draft.points.map((point, index) => <View key={index} style={styles.row}><Ionicons name="location-outline" size={24} color={colors.green}/><View style={{ flex: 1 }}><Text style={styles.rowLabel}>{draft.points.length === 1 ? 'Task location' : index === 0 ? 'Pickup' : index === draft.points.length - 1 ? 'Drop-off' : 'Stop ' + (index + 1)}</Text><Text style={styles.rowValue}>{point.label}</Text></View></View>)}</Card><Card><Text style={styles.section}>{adminReview || quoted ? 'Your budget' : online ? 'Online task amount' : 'Your cash offer'}</Text><Text style={styles.title}>{draft.budgetPaise == null ? 'No budget entered' : money(draft.budgetPaise)}</Text><Body>Payment method · {online ? 'UPI (manual)' : 'Cash'}</Body>{online && <Body muted>Company payment instructions and QR are available in Payments when payment is requested. Pay only the confirmed task amount. Admin verifies receipt manually; submitting this request does not charge you.</Body>}<Body muted>{adminReview ? 'Your task goes to admin for approval before TaskHeroes receive it. Any price or question from admin will appear in your task updates.' : quoted ? online ? 'The admin must confirm payment before quotes can be selected. The confirmed amount must cover the TaskHero you choose.' : 'Nearby TaskHeroes can send their own prices. You choose one; pay cash after the work.' : online ? 'Company payment link, UPI details or QR appear after submission. Your task remains pending until the admin records your receipt and confirms payment.' : 'This is the amount a TaskHero sees before accepting. Pay after the task is complete.'}</Body></Card>{draftMedia(draft).map(media => <Card key={media.id}><Text style={styles.section}>{media.purpose ? `Task ${media.purpose} recording` : 'Attachment'}</Text><Body>{media.name} · {media.kind} · {(media.sizeBytes / (1024 * 1024)).toFixed(1)} MB</Body>{!media.uploaded && mediaFileAvailable(media) && <MediaPlayer media={{ id: media.id, kind: media.kind, url: media.uri }} label={media.name}/>}<Body muted>{media.recorded ? 'Saved with this task' : media.uploaded ? 'Uploaded; metadata pending' : mediaFileAvailable(media) ? 'Ready to upload after confirmation' : 'File unavailable. Select it again.'}</Body>{!media.uploaded && !media.recorded && <Button label={`Replace ${media.purpose ?? 'attachment'}`} variant="secondary" disabled={busy} onPress={() => { void replaceMedia(media.id); }}/>} {!media.recorded && <Button label={`Clear ${media.purpose ?? 'attachment'}`} variant="ghost" disabled={busy} onPress={() => { void clearMedia(media.id); }}/>}</Card>)}{error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}<Button label={busy ? taskId ? 'Uploading…' : 'Submitting…' : taskId ? 'Retry attachment / continue' : adminReview ? 'Submit for admin approval' : online ? 'Confirm & await payment' : quoted ? 'Confirm & request quotes' : 'Confirm & find a TaskHero'} disabled={busy || draftMedia(draft).some(media => !media.recorded && !media.uploaded && !mediaFileAvailable(media))} onPress={onConfirm}/>{taskId && <Button label="View submitted task" variant="secondary" disabled={busy} onPress={()=>onViewTask(taskId)}/>}</>}<Button label="Back to task details" variant="ghost" disabled={busy || !!taskId} onPress={onBack}/></Screen>;
}
const styles = StyleSheet.create({
    eyebrow: { fontFamily: font, color: colors.green, fontWeight: '700', fontSize: 12 },
    title: { fontFamily: font, color: colors.ink, fontSize: 30, lineHeight: 38, fontWeight: '800', letterSpacing: -0.8, marginTop: 4 },
    meta: { fontFamily: font, color: colors.muted, fontSize: 14, lineHeight: 21, marginTop: 8 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12 },
    rowLabel: { fontFamily: font, color: colors.muted, fontSize: 12 },
    rowValue: { fontFamily: font, color: colors.ink, fontSize: 16, lineHeight: 24, fontWeight: '700', marginTop: 4 },
    section: { fontFamily: font, color: colors.ink, fontSize: 20, fontWeight: '800' },
    error: { fontFamily: font, color: colors.danger, fontSize: 14, lineHeight: 21 },
});

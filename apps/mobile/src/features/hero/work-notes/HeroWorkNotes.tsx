import { useCallback, useState } from 'react';
import { Text, TextInput } from 'react-native';
import { Button, Card, SectionTitle } from '../components/HeroUI';
import { ActionError, ui, useAction, useLive } from '../components/LiveUI';
import { WORK_NOTES_LIMIT } from './model';
import { readHeroWorkNotes, saveHeroWorkNotes } from './service';

/** Read-only by default; the server always rechecks assignment, acceptance and account status. */
export function HeroWorkNotes({ taskId, editable = false }: { taskId: string; editable?: boolean }) {
  const load = useCallback(async () => ({ note: await readHeroWorkNotes(taskId) }), [taskId]);
  const state = useLive(load, { pollMs: 15000 });
  const action = useAction();
  const [draft, setDraft] = useState<{ body: string; version: number } | null>(null);
  const [saved, setSaved] = useState(false);
  const editing = editable && draft !== null;
  const note = state.data?.note;
  return <><SectionTitle title="More info" /><Card>
    <Text style={ui.title}>TaskHero work notes</Text>
    <Text style={ui.copy}>Extra details about the work, shared with the customer and Taskro admins.</Text>
    {state.loading && !state.data ? <Text style={ui.copy}>Loading work notes…</Text> : null}
    <ActionError error={state.error} />
    {state.error ? <Button variant="secondary" label="Retry work notes" onPress={() => void state.reload()} /> : null}
    {editing ? <>
      <TextInput accessibilityLabel="TaskHero work notes" value={draft.body}
        onChangeText={body => { setSaved(false); setDraft({ ...draft, body }); }}
        placeholder="Add work details or progress updates" placeholderTextColor="#73756D"
        multiline editable={!action.busy} maxLength={WORK_NOTES_LIMIT}
        style={[ui.input, { minHeight: 140, textAlignVertical: 'top' }]} />
      <Text style={ui.copy}>{Array.from(draft.body).length}/{WORK_NOTES_LIMIT}</Text>
      <Button label={action.busy ? 'Saving…' : 'Save work notes'} disabled={action.busy} onPress={() => void action.run(async () => {
        await saveHeroWorkNotes(taskId, draft.body, draft.version);
        setDraft(null); setSaved(true); await state.reload(true);
      })} />
      <Button variant="secondary" label="Cancel" disabled={action.busy} onPress={() => { setDraft(null); setSaved(false); void state.reload(true); }} />
    </> : <>
      {state.data ? <Text style={ui.copy}>{note?.body || 'No work notes added yet.'}</Text> : null}
      {note ? <Text style={ui.copy}>Updated {new Date(note.updated_at).toLocaleString()}</Text> : null}
      {editable && state.data && !state.error ? <Button variant="secondary" label={note?.body ? 'Edit work notes' : 'Add work notes'} onPress={() => { setSaved(false); setDraft({ body: note?.body ?? '', version: note?.version ?? 0 }); }} /> : null}
      {!editable ? <Text style={ui.copy}>Work notes can be edited by the assigned active TaskHero after acceptance, while the task is active.</Text> : null}
    </>}
    {editing ? <ActionError error={action.error} /> : null}
    {saved ? <Text accessibilityLiveRegion="polite" style={ui.copy}>Work notes saved.</Text> : null}
  </Card></>;
}

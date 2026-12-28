export const WORK_NOTES_LIMIT = 4000;
export const WORK_NOTES_ACTIVE_STATUSES = ['accepted', 'en_route', 'arrived', 'started', 'in_progress', 'proof_submitted', 'awaiting_confirmation'];

export interface HeroWorkNote {
  task_id: string;
  body: string;
  updated_by: string;
  updated_at: string;
  version: number;
}

export function canEditWorkNotes(task: { assigned_hero_id: string | null; status: string }, profile: { id: string; role: string; status: string }) {
  return task.assigned_hero_id === profile.id && profile.role === 'hero' && profile.status === 'active' && WORK_NOTES_ACTIVE_STATUSES.includes(task.status);
}

export function normalizeWorkNotes(body: string) {
  if (body.includes('\0')) throw new Error('Remove unsupported characters from your work notes.');
  if (Array.from(body).length > WORK_NOTES_LIMIT) throw new Error(`Work notes must be ${WORK_NOTES_LIMIT} characters or fewer.`);
  return body.trim();
}

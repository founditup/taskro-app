# Hero work notes

LiveTasks mounts the editor for its assigned Hero. Notes are separate from `tasks.description`.

Main can mount the participant reader on customer/admin detail screens with:

```tsx
import { HeroWorkNotes } from '../path/to/features/hero/work-notes';

<HeroWorkNotes key={task.id} taskId={task.id} />
```

The default is read-only. The exported `readHeroWorkNotes(taskId)` service is available for custom layouts. Read-only readers are mounted in customer tracking and the admin task detail panel. Authenticated admins may also query `task_hero_work_notes` using their existing server Supabase client; direct service-role SELECT is intentionally not granted.

Deploy the migration before mounting in production. Apply `20261226034017_hero_work_notes.sql` through the normal release process; this agent does not apply it. The matching rollback removes the notes table and RPC, leaving tasks untouched. SQL smoke tests must run only against a disposable database and roll back fixtures. UI drafts survive failed saves, and optimistic note versions reject stale updates.

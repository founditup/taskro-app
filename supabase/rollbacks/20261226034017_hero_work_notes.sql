-- Release rollback: removes saved work notes; export them first if preservation is needed.
-- Does not modify the customer's task description or any task state.
begin;
drop function if exists public.save_task_hero_work_notes(uuid,text,integer);
drop table if exists public.task_hero_work_notes;
notify pgrst,'reload schema';
commit;

-- Run only in a disposable DB AFTER the matching release rollback.
begin;
do $$
begin
  assert to_regclass('public.task_hero_work_notes') is null;
  assert to_regprocedure('public.save_task_hero_work_notes(uuid,text,integer)') is null;
  assert exists(select 1 from information_schema.columns where table_schema='public' and table_name='tasks' and column_name='description');
  raise notice 'Hero notes rollback removes feature objects and preserves customer description column';
end $$;
select 'PASS hero work notes rollback preserves customer task description' as result;
rollback;

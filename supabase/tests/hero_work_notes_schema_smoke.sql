-- Read-only schema/permission verification; does not create fixtures or save notes.
begin read only;
do $$
begin
  assert to_regclass('public.task_hero_work_notes') is not null;
  assert to_regprocedure('public.save_task_hero_work_notes(uuid,text,integer)') is not null;
  assert (select relrowsecurity from pg_class where oid='public.task_hero_work_notes'::regclass);
  assert has_table_privilege('authenticated','public.task_hero_work_notes','SELECT');
  assert not has_table_privilege('authenticated','public.task_hero_work_notes','INSERT');
  assert not has_table_privilege('authenticated','public.task_hero_work_notes','UPDATE');
  assert not has_table_privilege('authenticated','public.task_hero_work_notes','DELETE');
  assert not has_table_privilege('anon','public.task_hero_work_notes','SELECT');
  assert has_function_privilege('authenticated','public.save_task_hero_work_notes(uuid,text,integer)','EXECUTE');
  assert not has_function_privilege('anon','public.save_task_hero_work_notes(uuid,text,integer)','EXECUTE');
  assert not has_function_privilege('service_role','public.save_task_hero_work_notes(uuid,text,integer)','EXECUTE');
  assert exists(select 1 from pg_policies where schemaname='public' and tablename='task_hero_work_notes'
    and policyname='task_hero_work_notes_participant_read' and cmd='SELECT');
  assert not exists(select 1 from pg_policies where schemaname='public' and tablename='task_hero_work_notes' and cmd<>'SELECT');
  assert exists(select 1 from information_schema.columns where table_schema='public' and table_name='tasks' and column_name='description');
  raise notice 'Hero work notes schema and least-privilege grants passed';
end $$;
select 'PASS hero work notes schema, RLS and least-privilege grants' as result;
rollback;

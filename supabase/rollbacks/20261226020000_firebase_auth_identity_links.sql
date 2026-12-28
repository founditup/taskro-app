-- Apply only when deliberately rolling back Firebase identity support.
-- Existing identity links are lost; export them privately before a production rollback.
begin;
drop function public.firebase_identity_lookup(text,text,text);
drop function public.bind_firebase_identity(text,uuid);
drop table private.firebase_auth_identities;
-- Restore the exact pre-migration email enqueue behavior.
create or replace function private.enqueue_task_email(t public.tasks,target uuid,address text,kind text,suffix text default '')
returns void language sql security definer set search_path='' as $$
 insert into public.task_email_outbox(task_id,recipient_id,recipient_email,event_key,template,payload)
 select t.id,target,lower(trim(address)),t.id::text||':'||kind||':'||lower(trim(address))||':'||suffix,kind,
 jsonb_build_object('task_number',t.task_number,'title',t.title)
 where address is not null and position('@' in address)>1
 on conflict(event_key) do nothing;
$$;
revoke all on function private.enqueue_task_email(public.tasks,uuid,text,text,text) from public,anon,authenticated;
notify pgrst,'reload schema';
commit;

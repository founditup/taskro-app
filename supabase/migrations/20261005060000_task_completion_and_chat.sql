-- Open a private task conversation when a verified TaskHero claims the job.
create or replace function private.sync_task_conversation()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_conversation uuid;
begin
  if new.assigned_hero_id is null or new.assigned_hero_id is not distinct from old.assigned_hero_id then
    return new;
  end if;
  insert into public.conversations(task_id) values (new.id)
    on conflict (task_id) do update set closed_at = null
    returning id into v_conversation;
  if old.assigned_hero_id is not null then
    delete from public.conversation_participants
    where conversation_id = v_conversation and user_id = old.assigned_hero_id;
  end if;
  insert into public.conversation_participants(conversation_id,user_id)
  values (v_conversation,new.customer_id),(v_conversation,new.assigned_hero_id)
  on conflict do nothing;
  return new;
end $$;
revoke all on function private.sync_task_conversation() from public,anon,authenticated;
create trigger task_assignment_conversation after update of assigned_hero_id on public.tasks
for each row execute function private.sync_task_conversation();

create or replace function public.complete_task_checklist_item(p_item_id uuid)
returns public.task_checklist_items language plpgsql security definer set search_path = '' as $$
declare v_item public.task_checklist_items;
begin
  select i.* into v_item from public.task_checklist_items i
  join public.tasks t on t.id = i.task_id
  where i.id = p_item_id and t.assigned_hero_id = auth.uid()
    and t.status in ('started','in_progress') for update of i;
  if not found then raise exception 'Checklist item is unavailable' using errcode='42501'; end if;
  if v_item.completed_at is null then
    update public.task_checklist_items set completed_at=now(),completed_by=auth.uid()
    where id=p_item_id returning * into v_item;
  end if;
  return v_item;
end $$;
revoke all on function public.complete_task_checklist_item(uuid) from public,anon;
grant execute on function public.complete_task_checklist_item(uuid) to authenticated;

-- The application has no system worker yet. Advance proof to customer confirmation
-- atomically, while enforcing uploaded evidence and checklist completion.
create or replace function public.transition_task_status(p_task_id uuid, p_to public.task_status, p_expected_version integer, p_payload jsonb default '{}'::jsonb)
returns public.tasks language plpgsql security definer set search_path = '' as $$
declare v_task public.tasks; v_actor text; v_from public.task_status;
begin
  if auth.uid() is null then raise exception 'authentication required' using errcode='28000'; end if;
  select * into v_task from public.tasks where id=p_task_id for update;
  if not found then raise exception 'task not found' using errcode='P0002'; end if;
  if v_task.version <> p_expected_version then raise exception 'task version conflict' using errcode='40001'; end if;
  v_actor := case when private.is_admin(null) then 'admin' when auth.uid()=v_task.customer_id then 'customer' when auth.uid()=v_task.assigned_hero_id then 'hero' else null end;
  if v_actor is null then raise exception 'not a task participant' using errcode='42501'; end if;
  if not exists(select 1 from private.task_status_transitions where from_status=v_task.status and to_status=p_to and actor=v_actor) then
    raise exception 'transition % -> % not permitted for %',v_task.status,p_to,v_actor using errcode='22023';
  end if;
  if p_to = 'proof_submitted' then
    if not exists(select 1 from public.task_proofs where task_id=p_task_id and submitted_by=v_task.assigned_hero_id and storage_path is not null) then
      raise exception 'Upload task proof before submitting' using errcode='22023';
    end if;
    if exists(select 1 from public.task_checklist_items where task_id=p_task_id and is_required and completed_at is null) then
      raise exception 'Complete required checklist items' using errcode='22023';
    end if;
    if exists(
      select 1 from public.categories c, unnest(c.required_proofs) required(kind)
      where c.id=v_task.category_id and not exists(
        select 1 from public.task_proofs p where p.task_id=p_task_id and p.kind=required.kind and p.storage_path is not null
      )
    ) then raise exception 'Upload every required proof type' using errcode='22023'; end if;
  end if;
  v_from := v_task.status;
  update public.tasks set status=p_to, version=version+1,
    accepted_at=case when p_to='accepted' then now() else accepted_at end,
    started_at=case when p_to in ('started','in_progress') and started_at is null then now() else started_at end,
    completed_at=case when p_to='completed' then now() else completed_at end,
    cancelled_at=case when p_to='cancelled' then now() else cancelled_at end
  where id=p_task_id returning * into v_task;
  insert into public.task_events(task_id,actor_id,event_type,from_status,to_status,payload)
  values(p_task_id,auth.uid(),'status_changed',v_from,p_to,coalesce(p_payload,'{}'));
  if p_to='proof_submitted' then
    update public.tasks set status='awaiting_confirmation',version=version+1
    where id=p_task_id returning * into v_task;
    insert into public.task_events(task_id,actor_id,event_type,from_status,to_status,payload)
    values(p_task_id,auth.uid(),'status_changed','proof_submitted','awaiting_confirmation','{"automatic":true}');
  end if;
  return v_task;
end $$;
revoke all on function public.transition_task_status(uuid,public.task_status,integer,jsonb) from public,anon;
grant execute on function public.transition_task_status(uuid,public.task_status,integer,jsonb) to authenticated;

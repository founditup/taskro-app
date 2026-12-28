-- Browser crashes must not leave a task permanently blocked by a ringing call.
create or replace function public.start_task_call(p_task_id uuid, p_kind text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_task public.tasks; v_call_id uuid; v_recipient uuid;
begin
  if auth.uid() is null then raise exception 'Sign in required' using errcode='28000'; end if;
  if p_kind not in ('voice','video') then raise exception 'Invalid call kind' using errcode='22023'; end if;
  select * into v_task from public.tasks where id = p_task_id for update;
  if not found or auth.uid() not in (v_task.customer_id,v_task.assigned_hero_id)
    or not private.can_access_task_call(v_task.id,v_task.customer_id,v_task.assigned_hero_id) then
    raise exception 'Call is not available for this task' using errcode='42501';
  end if;
  update public.call_sessions set status='ended',ended_at=now()
    where task_id=p_task_id and status='ringing' and created_at < now() - interval '2 minutes';
  update public.call_sessions set status='ended',ended_at=now()
    where task_id=p_task_id and status='active' and answered_at < now() - interval '2 hours';
  select id into v_call_id from public.call_sessions
    where task_id = p_task_id and status in ('ringing','active') limit 1;
  if found then return v_call_id; end if;
  insert into public.call_sessions(task_id,customer_id,hero_id,caller_id,kind)
    values (p_task_id,v_task.customer_id,v_task.assigned_hero_id,auth.uid(),p_kind)
    returning id into v_call_id;
  v_recipient := case when auth.uid() = v_task.customer_id then v_task.assigned_hero_id else v_task.customer_id end;
  insert into public.notifications(user_id,channel,template_key,title,body,data,status)
    values (v_recipient,'in_app','incoming_task_call','Incoming task call',
      'Open the task to answer',jsonb_build_object('task_id',p_task_id,'call_id',v_call_id,'kind',p_kind),'sent');
  return v_call_id;
end $$;

create or replace function public.answer_task_call(p_call_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_call public.call_sessions;
begin
  select * into v_call from public.call_sessions where id = p_call_id for update;
  if not found or v_call.status <> 'ringing' or v_call.created_at < now() - interval '2 minutes'
    or auth.uid() not in (v_call.customer_id,v_call.hero_id)
    or auth.uid() = v_call.caller_id
    or not private.can_access_task_call(v_call.task_id,v_call.customer_id,v_call.hero_id) then
    raise exception 'Call cannot be answered' using errcode='42501';
  end if;
  update public.call_sessions set status='active',answered_at=now() where id=p_call_id;
end $$;

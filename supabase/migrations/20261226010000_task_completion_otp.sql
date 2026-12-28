-- Completion-only OTP: no login/auth changes. Codes never enter exposed tables,
-- notifications, events, or TaskHero responses. Ordinary failures must COMMIT.
begin;

create table private.task_completion_codes (
  task_id uuid primary key references public.tasks(id) on delete cascade,
  customer_id uuid not null references public.profiles(id),
  hero_id uuid not null references public.hero_profiles(user_id),
  code_hash text,
  issued_at timestamptz not null,
  expires_at timestamptz not null,
  failed_attempts integer not null default 0 check (failed_attempts between 0 and 5),
  locked_until timestamptz,
  consumed_at timestamptz,
  redeemed_task_version integer,
  check (expires_at > issued_at)
);
alter table private.task_completion_codes enable row level security;
revoke all on private.task_completion_codes from public,anon,authenticated,service_role;

create function private.assert_task_completion_evidence(p_task_id uuid, p_hero_id uuid, p_category_id uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
  if not exists(select 1 from public.task_proofs
    where task_id=p_task_id and submitted_by=p_hero_id and nullif(btrim(storage_path),'') is not null) then
    raise exception 'Upload task proof before completing' using errcode='22023';
  end if;
  if exists(select 1 from public.task_checklist_items
    where task_id=p_task_id and is_required and completed_at is null) then
    raise exception 'Complete required checklist items' using errcode='22023';
  end if;
  if exists(select 1 from public.categories c, unnest(c.required_proofs) required(kind)
    where c.id=p_category_id and not exists(select 1 from public.task_proofs p
      where p.task_id=p_task_id and p.submitted_by=p_hero_id and p.kind=required.kind
        and nullif(btrim(p.storage_path),'') is not null)) then
    raise exception 'Upload every required proof type' using errcode='22023';
  end if;
end $$;
revoke all on function private.assert_task_completion_evidence(uuid,uuid,uuid) from public,anon,authenticated,service_role;

-- All challenge operations lock the task FIRST, then its private challenge row.
-- No client-settable session flag is used to authorize completion.
create function private.guard_task_completion_code()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  if new.status='completed' and old.status is distinct from new.status then
    if old.status<>'awaiting_confirmation' or new.assigned_hero_id is distinct from old.assigned_hero_id
      or new.customer_id is distinct from old.customer_id
      or auth.uid() is distinct from old.assigned_hero_id
      or not exists(select 1 from private.task_completion_codes c
        where c.task_id=old.id and c.customer_id=old.customer_id and c.hero_id=old.assigned_hero_id
          and c.consumed_at is not null and c.code_hash is null
          and c.redeemed_task_version=old.version) then
      raise exception 'Task completion requires customer code verification by the assigned TaskHero' using errcode='42501';
    end if;
  end if;
  if new.assigned_hero_id is distinct from old.assigned_hero_id
    or new.customer_id is distinct from old.customer_id
    or (new.status is distinct from old.status and new.status not in ('awaiting_confirmation','completed','payment_released','rated')) then
    update private.task_completion_codes set code_hash=null,consumed_at=null,redeemed_task_version=null
      where task_id=old.id;
  end if;
  return new;
end $$;
revoke all on function private.guard_task_completion_code() from public,anon,authenticated,service_role;
create trigger task_completion_code_guard before update on public.tasks
for each row execute function private.guard_task_completion_code();

create function public.request_task_completion_code(p_task_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare t public.tasks; c private.task_completion_codes; v_now timestamptz:=clock_timestamp();
  v_bytes bytea; v_number integer; v_code text; v_failures integer:=0;
begin
  if auth.uid() is null then raise exception 'authentication required' using errcode='28000'; end if;
  select * into t from public.tasks where id=p_task_id for update;
  if not found or t.customer_id<>auth.uid() then
    raise exception 'Task is unavailable' using errcode='42501';
  end if;
  if not exists(select 1 from public.profiles where id=auth.uid() and status='active') then
    raise exception 'Active customer account required' using errcode='42501';
  end if;
  if t.status<>'awaiting_confirmation' or t.assigned_hero_id is null then
    raise exception 'Task is not ready for completion' using errcode='22023';
  end if;
  perform private.assert_task_completion_evidence(t.id,t.assigned_hero_id,t.category_id);
  select * into c from private.task_completion_codes where task_id=t.id for update;
  v_now:=clock_timestamp();
  if found then
    if c.locked_until>v_now then
      return jsonb_build_object('ok',false,'error','locked','attempts_remaining',0,'retry_at',c.locked_until);
    end if;
    if c.issued_at+interval '60 seconds'>v_now then
      return jsonb_build_object('ok',false,'error','rate_limited','retry_at',c.issued_at+interval '60 seconds');
    end if;
    -- Refresh cannot wash out failed attempts. Only expiry of a lock resets them.
    v_failures:=case when c.locked_until is not null and c.locked_until<=v_now then 0 else c.failed_attempts end;
  end if;
  -- Rejection sampling over OS-backed pgcrypto bytes; preserves leading zeros.
  loop
    v_bytes:=extensions.gen_random_bytes(3);
    v_number:=get_byte(v_bytes,0)*65536+get_byte(v_bytes,1)*256+get_byte(v_bytes,2);
    if v_number<16000000 then
      v_code:=lpad((v_number%1000000)::text,6,'0');
      exit when c.code_hash is null or extensions.crypt(v_code,c.code_hash) is distinct from c.code_hash;
    end if;
  end loop;
  insert into private.task_completion_codes(task_id,customer_id,hero_id,code_hash,issued_at,expires_at,failed_attempts)
  values(t.id,t.customer_id,t.assigned_hero_id,extensions.crypt(v_code,extensions.gen_salt('bf',10)),
    v_now,v_now+interval '10 minutes',v_failures)
  on conflict(task_id) do update set customer_id=excluded.customer_id,hero_id=excluded.hero_id,
    code_hash=excluded.code_hash,issued_at=excluded.issued_at,expires_at=excluded.expires_at,
    failed_attempts=excluded.failed_attempts,locked_until=null,consumed_at=null,redeemed_task_version=null;
  return jsonb_build_object('ok',true,'code',v_code,'expires_at',v_now+interval '10 minutes','retry_after_seconds',60);
end $$;
revoke all on function public.request_task_completion_code(uuid) from public,anon,service_role;
grant execute on function public.request_task_completion_code(uuid) to authenticated;

create function public.complete_task_with_code(p_task_id uuid,p_code text,p_expected_version integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare t public.tasks; c private.task_completion_codes; v_now timestamptz; v_attempts integer;
begin
  if auth.uid() is null then raise exception 'authentication required' using errcode='28000'; end if;
  select * into t from public.tasks where id=p_task_id for update;
  if not found or t.assigned_hero_id is distinct from auth.uid() then
    raise exception 'Task is unavailable' using errcode='42501';
  end if;
  if not exists(select 1 from public.profiles where id=auth.uid() and role='hero' and status='active') then
    raise exception 'Active assigned TaskHero account required' using errcode='42501';
  end if;
  if t.status<>'awaiting_confirmation' then
    raise exception 'Task is not ready for completion' using errcode='22023';
  end if;
  if p_expected_version is null or t.version<>p_expected_version then
    raise exception 'task version conflict' using errcode='40001';
  end if;
  perform private.assert_task_completion_evidence(t.id,t.assigned_hero_id,t.category_id);
  select * into c from private.task_completion_codes where task_id=t.id for update;
  v_now:=clock_timestamp();
  if not found or c.customer_id<>t.customer_id or c.hero_id<>t.assigned_hero_id then
    return jsonb_build_object('ok',false,'error','code_required','attempts_remaining',5);
  end if;
  if c.locked_until>v_now then
    return jsonb_build_object('ok',false,'error','locked','attempts_remaining',0,'retry_at',c.locked_until);
  end if;
  if c.code_hash is null or c.consumed_at is not null or c.failed_attempts>=5 then
    return jsonb_build_object('ok',false,'error','code_required','attempts_remaining',greatest(0,5-c.failed_attempts));
  end if;
  if c.expires_at<=v_now then
    return jsonb_build_object('ok',false,'error','expired_code','attempts_remaining',5-c.failed_attempts);
  end if;
  if p_code is null or p_code!~'^[0-9]{6}$' or length(p_code)<>6
    or extensions.crypt(p_code,c.code_hash) is distinct from c.code_hash then
    v_attempts:=c.failed_attempts+1;
    update private.task_completion_codes set failed_attempts=v_attempts,
      locked_until=case when v_attempts=5 then v_now+interval '15 minutes' else null end
      where task_id=t.id;
    if v_attempts=5 then
      return jsonb_build_object('ok',false,'error','locked','attempts_remaining',0,'retry_at',v_now+interval '15 minutes');
    end if;
    return jsonb_build_object('ok',false,'error','invalid_code','attempts_remaining',5-v_attempts);
  end if;
  update private.task_completion_codes set code_hash=null,consumed_at=v_now,redeemed_task_version=t.version where task_id=t.id;
  update public.tasks set status='completed',completed_at=v_now,version=version+1
    where id=t.id returning * into t;
  insert into public.task_events(task_id,actor_id,event_type,from_status,to_status,payload)
    values(t.id,auth.uid(),'status_changed','awaiting_confirmation','completed','{"completion_method":"in_app_code"}');
  return jsonb_build_object('ok',true,'task',to_jsonb(t));
end $$;
revoke all on function public.complete_task_with_code(uuid,text,integer) from public,anon,service_role;
grant execute on function public.complete_task_with_code(uuid,text,integer) to authenticated;

-- Read-only UI status, with the same participants as the dedicated completion RPCs.
-- STABLE uses a consistent statement snapshot across task/challenge/account reads.
create function public.task_completion_code_status(p_task_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare t public.tasks; c private.task_completion_codes; v_now timestamptz:=statement_timestamp();
begin
  if auth.uid() is null then raise exception 'authentication required' using errcode='28000'; end if;
  select * into t from public.tasks where id=p_task_id;
  if not found or not exists(select 1 from public.profiles p
    where p.id=auth.uid() and p.status='active' and
      (p.id=t.customer_id or (p.id=t.assigned_hero_id and p.role='hero'))) then
    raise exception 'Task is unavailable' using errcode='42501';
  end if;
  select * into c from private.task_completion_codes where task_id=t.id
    and customer_id=t.customer_id and hero_id=t.assigned_hero_id;
  if not found then
    return jsonb_build_object('status','not_issued','expires_at',null,'attempts_remaining',null);
  end if;
  if t.status in ('completed','payment_released','rated') and t.completed_at is not null
    and c.consumed_at is not null and c.redeemed_task_version is not null then
    return jsonb_build_object('status','verified','expires_at',null,'attempts_remaining',null);
  end if;
  if t.status<>'awaiting_confirmation' then
    return jsonb_build_object('status','not_issued','expires_at',null,'attempts_remaining',null);
  end if;
  if c.locked_until>v_now then
    return jsonb_build_object('status','locked','expires_at',c.expires_at,'attempts_remaining',0);
  end if;
  if c.code_hash is null or c.consumed_at is not null or c.failed_attempts>=5 then
    return jsonb_build_object('status','not_issued','expires_at',null,'attempts_remaining',null);
  end if;
  if c.expires_at<=v_now then
    return jsonb_build_object('status','expired','expires_at',c.expires_at,'attempts_remaining',5-c.failed_attempts);
  end if;
  return jsonb_build_object('status','active','expires_at',c.expires_at,'attempts_remaining',5-c.failed_attempts);
end $$;
revoke all on function public.task_completion_code_status(uuid) from public,anon,service_role;
grant execute on function public.task_completion_code_status(uuid) to authenticated;
comment on function public.task_completion_code_status(uuid) is 'Read-only completion status for current active task customer/assigned hero. Returns no code, hash, participant identifiers or mutation capability.';

-- Keep the existing optimistic locking, actor transitions and evidence workflow.
-- Completion is now possible ONLY through the dedicated OTP RPC above.
create or replace function public.transition_task_status(p_task_id uuid,p_to public.task_status,p_expected_version integer,p_payload jsonb default '{}'::jsonb)
returns public.tasks language plpgsql security definer set search_path='' as $$
declare v_task public.tasks; v_actor text; v_from public.task_status;
begin
  if auth.uid() is null then raise exception 'authentication required' using errcode='28000'; end if;
  if p_to='completed' then
    raise exception 'Use complete_task_with_code to verify the customer completion code' using errcode='42501';
  end if;
  select * into v_task from public.tasks where id=p_task_id for update;
  if not found then raise exception 'task not found' using errcode='P0002'; end if;
  if v_task.version<>p_expected_version or p_expected_version is null then raise exception 'task version conflict' using errcode='40001'; end if;
  v_actor:=case when private.is_admin(null) then 'admin' when auth.uid()=v_task.customer_id then 'customer' when auth.uid()=v_task.assigned_hero_id then 'hero' else null end;
  if v_actor is null then raise exception 'not a task participant' using errcode='42501'; end if;
  if not exists(select 1 from private.task_status_transitions where from_status=v_task.status and to_status=p_to and actor=v_actor) then
    raise exception 'transition % -> % not permitted for %',v_task.status,p_to,v_actor using errcode='22023';
  end if;
  if p_to='proof_submitted' then
    perform private.assert_task_completion_evidence(v_task.id,v_task.assigned_hero_id,v_task.category_id);
  end if;
  v_from:=v_task.status;
  update public.tasks set status=p_to,version=version+1,
    accepted_at=case when p_to='accepted' then now() else accepted_at end,
    started_at=case when p_to in ('started','in_progress') and started_at is null then now() else started_at end,
    cancelled_at=case when p_to='cancelled' then now() else cancelled_at end
  where id=p_task_id returning * into v_task;
  insert into public.task_events(task_id,actor_id,event_type,from_status,to_status,payload)
    values(p_task_id,auth.uid(),'status_changed',v_from,p_to,coalesce(p_payload,'{}'));
  if p_to='proof_submitted' then
    update public.tasks set status='awaiting_confirmation',version=version+1 where id=p_task_id returning * into v_task;
    insert into public.task_events(task_id,actor_id,event_type,from_status,to_status,payload)
      values(p_task_id,auth.uid(),'status_changed','proof_submitted','awaiting_confirmation','{"automatic":true}');
  end if;
  return v_task;
end $$;
revoke all on function public.transition_task_status(uuid,public.task_status,integer,jsonb) from public,anon;
grant execute on function public.transition_task_status(uuid,public.task_status,integer,jsonb) to authenticated;

comment on function public.request_task_completion_code(uuid) is 'Customer-only, ten-minute completion code; never persist response in shared state. Reissue cooldown 60 seconds.';
comment on function public.complete_task_with_code(uuid,text,integer) is 'Assigned hero only. Commit ok=false responses to retain failed attempts. Five guesses lock for 15 minutes. Not a login OTP.';
notify pgrst,'reload schema';
commit;

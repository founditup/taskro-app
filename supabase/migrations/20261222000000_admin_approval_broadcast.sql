-- All new tasks require explicit operations approval. Existing work keeps its lifecycle.
alter table public.tasks
  add column approval_status text not null default 'approved' check (approval_status in ('pending','approved','rejected')),
  add column approval_required boolean not null default false,
  add column approval_requested_at timestamptz,
  add column approved_at timestamptz,
  add column approved_by uuid references public.profiles(id);
alter table public.tasks alter column approval_status set default 'pending';
alter table public.tasks alter column approval_required set default true;
create index tasks_approval_queue on public.tasks(approval_status,approval_requested_at)
  where approval_required and approval_status='pending';

create function private.guard_task_approval() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if TG_OP='INSERT' then
    -- Customer-supplied values must never opt out of review.
    new.approval_required := true;
    new.approval_status := 'pending';
    new.approved_at := null;
    new.approved_by := null;
    new.approval_requested_at := null;
    new.payment_method := 'cash';
    new.cash_reconciliation_status := 'not_applicable';
  else
    if new.approval_required is distinct from old.approval_required then
      raise exception 'Approval requirement is immutable' using errcode='42501';
    end if;
    if (new.approval_status,new.approved_at,new.approved_by) is distinct from
       (old.approval_status,old.approved_at,old.approved_by)
       and not private.is_admin(array['operations']::public.admin_role[]) then
      raise exception 'Operations administrator approval required' using errcode='42501';
    end if;
    if new.approval_required and new.payment_method <> 'cash' then
      raise exception 'New tasks use cash after completion' using errcode='23514';
    end if;
  end if;
  if new.approval_required and new.approval_status <> 'approved'
    and (new.status not in ('draft','cancelled','expired') or new.assigned_hero_id is not null) then
    raise exception 'Admin approval required before dispatch' using errcode='23514';
  end if;
  return new;
end $$;
revoke all on function private.guard_task_approval() from public,anon,authenticated;
create trigger task_approval_guard before insert or update on public.tasks
for each row execute function private.guard_task_approval();

-- Seal all submitted scope, including legacy cash drafts that now await approval.
create or replace function private.guard_manual_scope() returns trigger
language plpgsql security definer set search_path='' as $$
declare t public.tasks;
begin
  select * into t from public.tasks where id=new.task_id for share;
  if t.pricing_status not in ('legacy','collecting')
     or (t.approval_required and t.approval_requested_at is not null) then
    raise exception 'Submitted task scope is closed' using errcode='23514';
  end if;
  return new;
end $$;

-- The customer's budget is optional for a task under manual operations review.
alter table public.tasks drop constraint cash_booking_offer_required;
alter table public.tasks add constraint cash_booking_offer_required check (
  approval_required or payment_method <> 'cash' or status='draft' or customer_budget_paise>=5000);

create or replace function public.submit_cash_task(p_task_id uuid)
returns public.tasks language plpgsql security definer set search_path='' as $$
declare t public.tasks;
begin
  select * into t from public.tasks where id=p_task_id for update;
  if not found or t.customer_id is distinct from auth.uid() then
    raise exception 'Customer required' using errcode='42501';
  end if;
  if t.approval_required then
    if t.approval_requested_at is not null then return t; end if;
    if t.status <> 'draft' or t.payment_method <> 'cash' or t.expires_at <= now()
      or not exists(select 1 from public.task_stops where task_id=t.id) then
      raise exception 'Cash draft with a location required' using errcode='22023';
    end if;
    update public.tasks set approval_requested_at=now(),version=version+1 where id=t.id returning * into t;
    insert into public.task_events(task_id,actor_id,event_type,from_status,to_status,payload)
    values(t.id,auth.uid(),'status_changed','draft','draft','{"approval_status":"pending"}');
    return t;
  end if;
  if t.status <> 'draft' or t.payment_method <> 'cash' or t.customer_budget_paise is null
    or t.customer_budget_paise<5000 or not exists(select 1 from public.task_stops where task_id=t.id) then
    raise exception 'Cash draft with an offer and location required' using errcode='22023';
  end if;
  update public.tasks set status='requested',cash_reconciliation_status='expected',version=version+1
  where id=t.id returning * into t;
  insert into public.task_events(task_id,actor_id,event_type,from_status,to_status,payload)
  values(t.id,auth.uid(),'status_changed','draft','requested','{"payment_method":"cash"}');
  return t;
end $$;

create or replace function public.admin_approve_task(p_task_id uuid,p_expected_version integer,p_message text default null)
returns public.tasks language plpgsql security definer set search_path='' as $$
declare t public.tasks;
begin
  if not private.is_admin(array['operations']::public.admin_role[]) then
    raise exception 'Operations administrator required' using errcode='42501';
  end if;
  select * into t from public.tasks where id=p_task_id for update;
  if not found then raise exception 'Task not found' using errcode='P0002'; end if;
  if t.approval_status='approved' and t.approval_required then return t; end if;
  if t.version is distinct from p_expected_version then raise exception 'Task version conflict' using errcode='40001'; end if;
  if not t.approval_required or t.approval_status<>'pending' or t.status<>'draft'
    or t.expires_at<=now() or t.assigned_hero_id is not null
    or (t.approval_requested_at is null and t.pricing_status not in ('pending','question','offered','rejected','accepted'))
    or not exists(select 1 from public.task_stops where task_id=t.id) then
    raise exception 'Submitted pending task required' using errcode='22023';
  end if;
  update public.tasks set approval_status='approved',approved_at=now(),approved_by=auth.uid(),
    approval_requested_at=coalesce(approval_requested_at,now()),
    pricing_status=case when pricing_status='legacy' then 'legacy' else 'accepted' end,
    status='requested',cash_reconciliation_status='expected',version=version+1
    where id=t.id returning * into t;
  insert into public.task_events(task_id,actor_id,event_type,from_status,to_status,payload)
  values(t.id,auth.uid(),'status_changed','draft','requested',
    jsonb_build_object('approval_status','approved','message',nullif(trim(p_message),'')));
  insert into public.notifications(user_id,channel,template_key,title,body,data,status,deduplication_key)
  values(t.customer_id,'in_app','task_approved','Your task is approved','Your task is now available to TaskHeroes',
    jsonb_build_object('task_id',t.id),'sent','approved-task:'||t.id::text)
  on conflict(user_id,channel,deduplication_key) where deduplication_key is not null do nothing;
  return t;
end $$;
revoke all on function public.admin_approve_task(uuid,integer,text) from public,anon;
grant execute on function public.admin_approve_task(uuid,integer,text) to authenticated;

create or replace function private.require_manual_dispatch(t public.tasks) returns void
language plpgsql security definer set search_path='' as $$
begin
  if t.approval_required then
    if t.approval_status <> 'approved' then raise exception 'Admin approval required' using errcode='23514'; end if;
    return;
  end if;
  if t.pricing_status='legacy' then return; end if;
  if t.pricing_status <> 'accepted' or t.expires_at <= clock_timestamp()
    or t.status not in ('requested','finding_hero','assigned') then
    raise exception 'Task has not been released for dispatch' using errcode='23514';
  end if;
  if t.payment_method='online' and not exists (
    select 1 from public.payments p where p.task_id=t.id and p.kind='task_charge'
      and p.status='captured' and p.amount_paise=t.customer_budget_paise
      and p.captured_paise=t.customer_budget_paise and p.refunded_paise=0
      and p.currency=t.currency and p.payer_id=t.customer_id) then
    raise exception 'Exact accepted price must be captured before dispatch' using errcode='23514';
  end if;
end $$;

create or replace function public.submit_manual_pricing(p_task_id uuid) returns public.tasks
language plpgsql security definer set search_path='' as $$
declare t public.tasks;
begin
  select * into t from public.tasks where id=p_task_id and customer_id=auth.uid() for update;
  if not found then raise exception 'Customer required' using errcode='42501'; end if;
  if t.pricing_status='pending' then return t; end if;
  if t.status <> 'draft' or t.expires_at <= clock_timestamp() or t.pricing_status <> 'collecting'
    or not exists (select 1 from public.task_stops where task_id=t.id) then
    raise exception 'Manual pricing draft with a stop required' using errcode='22023';
  end if;
  update public.tasks set pricing_status='pending',approval_requested_at=now(),version=version+1 where id=t.id returning * into t;
  return t;
end $$;

create or replace function public.respond_task_price(p_task_id uuid,p_entry_id bigint,p_action text,p_message text default null)
returns public.tasks language plpgsql security definer set search_path='' as $$
declare t public.tasks; e public.task_pricing_entries; new_state text;
begin
  select * into t from public.tasks where id=p_task_id and customer_id=auth.uid() for update;
  if not found then raise exception 'Customer required' using errcode='42501'; end if;
  select * into e from public.task_pricing_entries where task_id=t.id order by id desc limit 1;
  if not found or e.id is distinct from p_entry_id or t.status <> 'draft' or t.expires_at <= clock_timestamp()
    or p_action is null or not ((t.pricing_status='offered' and p_action in ('question','accept','reject'))
      or (t.pricing_status='question' and p_action='answer')) then
    raise exception 'Response does not match current pricing entry' using errcode='22023';
  end if;
  insert into public.task_pricing_entries(task_id,actor_id,kind,message)
  values (t.id,auth.uid(),p_action,nullif(trim(p_message),''));
  if p_action='accept' then
    update public.tasks set pricing_status='accepted',customer_budget_paise=e.amount_paise,
      status=case when approval_required and approval_status<>'approved' then 'draft' when payment_method='cash' then 'requested' else 'payment_pending' end::public.task_status,
      cash_reconciliation_status=case when payment_method='cash' then 'expected' else cash_reconciliation_status end,
      version=version+1 where id=t.id returning * into t;
    insert into public.task_events(task_id,actor_id,event_type,from_status,to_status,payload)
    values(t.id,auth.uid(),'status_changed','draft',t.status,jsonb_build_object('pricing_entry_id',e.id,'amount_paise',e.amount_paise));
  else
    new_state := case when p_action='reject' then 'rejected' else 'pending' end;
    update public.tasks set pricing_status=new_state,version=version+1 where id=t.id returning * into t;
  end if;
  return t;
end $$;

create or replace function public.claim_task(p_task_id uuid, p_latitude numeric, p_longitude numeric)
returns public.tasks language plpgsql security definer set search_path = '' as $$
declare
  v_task public.tasks;
  v_hero public.hero_profiles;
  v_from public.task_status;
  v_first public.task_stops;
  v_stop public.task_stops;
  v_previous public.task_stops;
  v_route_m double precision := 0;
begin
  if p_latitude is null or p_longitude is null or p_latitude not between -90 and 90
     or p_longitude not between -180 and 180 then
    raise exception 'A valid current location is required' using errcode = '22023';
  end if;
  select h.* into v_hero from public.hero_profiles h
  join public.profiles p on p.id = h.user_id
  where h.user_id = auth.uid() and p.status = 'active' and p.role = 'hero' and h.is_online;
  if not found then
    raise exception 'An active, online TaskHero account is required' using errcode = '42501';
  end if;
  select * into v_task from public.tasks where id = p_task_id for update;
  if not found or v_task.booking_mode <> 'instant'
     or v_task.status not in ('requested','finding_hero')
     or v_task.assigned_hero_id is not null
     or (v_task.expires_at is not null and v_task.expires_at <= now()) then
    raise exception 'Task is not available for instant claim' using errcode = '22023';
  end if;
  select * into v_first from public.task_stops where task_id = p_task_id order by sequence_no limit 1;
  if not found then raise exception 'Task location is not available' using errcode = '22023'; end if;
  if not v_task.approval_required and private.taskro_distance_m(p_latitude,p_longitude,v_first.latitude,v_first.longitude) > v_hero.service_radius_m then
    raise exception 'Task is outside your service radius' using errcode = '22023';
  end if;
  for v_stop in select * from public.task_stops where task_id = p_task_id order by sequence_no loop
    if v_previous.id is not null then
      v_route_m := v_route_m + private.taskro_distance_m(v_previous.latitude,v_previous.longitude,v_stop.latitude,v_stop.longitude);
    end if;
    v_previous := v_stop;
  end loop;
  if not v_task.approval_required and v_hero.max_task_distance_m is not null and v_route_m > v_hero.max_task_distance_m then
    raise exception 'Task route exceeds your maximum distance' using errcode = '22023';
  end if;
  v_from := v_task.status;
  update public.tasks set assigned_hero_id = auth.uid(), status = 'assigned', version = version + 1
  where id = p_task_id returning * into v_task;
  insert into public.task_events(task_id,actor_id,event_type,from_status,to_status,payload)
  values (p_task_id,auth.uid(),'status_changed',v_from,'assigned','{"booking_mode":"instant"}');
  return v_task;
end $$;

create or replace function private.notify_nearby_heroes() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.status <> 'requested' or old.status=new.status or new.assigned_hero_id is not null
    or new.approval_status<>'approved' then return new; end if;
  insert into public.notifications(user_id,channel,template_key,title,body,data,status,deduplication_key)
  select h.user_id,'in_app','nearby_task','New approved task','A customer request is ready for a TaskHero',
    jsonb_build_object('task_id',new.id),'sent','nearby-task:'||new.id::text
  from public.hero_profiles h join public.profiles p on p.id=h.user_id
  where p.role='hero' and p.status='active'
  on conflict(user_id,channel,deduplication_key) where deduplication_key is not null do nothing;
  return new;
end $$;

drop policy tasks_select on public.tasks;
create policy tasks_select on public.tasks for select to authenticated using (
  customer_id=(select auth.uid()) or assigned_hero_id=(select auth.uid()) or private.is_admin(null)
  or (business_id is not null and private.is_business_member(business_id))
  or (approval_status='approved' and status in ('requested','finding_hero') and exists(
    select 1 from public.hero_profiles h join public.profiles p on p.id=h.user_id
    where h.user_id=(select auth.uid()) and p.role='hero' and p.status='active')));

create or replace function public.available_task_stop_coordinates()
returns table(task_id uuid,sequence_no smallint,latitude numeric,longitude numeric)
language sql stable security definer set search_path='' as $$
  select s.task_id,s.sequence_no,s.latitude,s.longitude
  from public.task_stops s join public.tasks t on t.id=s.task_id
  where t.approval_status='approved' and t.status in ('requested','finding_hero')
    and t.assigned_hero_id is null and (t.expires_at is null or t.expires_at>now())
    and exists(select 1 from public.hero_profiles h join public.profiles p on p.id=h.user_id
      where h.user_id=(select auth.uid()) and p.role='hero' and p.status='active');
$$;

drop policy task_media_select on public.task_media;
create policy task_media_select on public.task_media for select to authenticated using (
  exists(select 1 from public.tasks t where t.id=task_id and (
    t.customer_id=(select auth.uid()) or t.assigned_hero_id=(select auth.uid())
    or private.is_admin(array['support','operations']::public.admin_role[])
    or (t.approval_status='approved' and t.status in ('requested','finding_hero') and exists(
      select 1 from public.hero_profiles h join public.profiles p on p.id=h.user_id
      where h.user_id=(select auth.uid()) and p.role='hero' and p.status='active')))));

-- No browser client receives write access to approval state.
notify pgrst,'reload schema';

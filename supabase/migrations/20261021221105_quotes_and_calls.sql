-- Customer-selected quotes and private task calls. No sample activity is inserted.
create index if not exists task_quotes_hero_status_idx on public.task_quotes(hero_id, status, created_at desc);
create index if not exists tasks_hero_created_idx on public.tasks(assigned_hero_id, created_at desc)
  where assigned_hero_id is not null;

-- A quote request is not an instant-claim job. Preserve the GPS, KYC and route
-- guards on the instant path, while preventing an unselected bidder from taking it.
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
  where h.user_id = auth.uid() and p.status = 'active' and h.is_online
    and h.kyc_status = 'approved';
  if not found then
    raise exception 'TaskHero verification and online availability required' using errcode = '42501';
  end if;
  select * into v_task from public.tasks where id = p_task_id for update;
  if not found or v_task.booking_mode <> 'instant'
     or v_task.status not in ('requested', 'finding_hero')
     or v_task.assigned_hero_id is not null
     or (v_task.expires_at is not null and v_task.expires_at <= now()) then
    raise exception 'Task is not available for instant claim' using errcode = '22023';
  end if;
  select * into v_first from public.task_stops where task_id = p_task_id order by sequence_no limit 1;
  if not found then raise exception 'Task location is not available' using errcode = '22023'; end if;
  if private.taskro_distance_m(p_latitude,p_longitude,v_first.latitude,v_first.longitude) > v_hero.service_radius_m then
    raise exception 'Task is outside your service radius' using errcode = '22023';
  end if;
  for v_stop in select * from public.task_stops where task_id = p_task_id order by sequence_no loop
    if v_previous.id is not null then
      v_route_m := v_route_m + private.taskro_distance_m(v_previous.latitude,v_previous.longitude,v_stop.latitude,v_stop.longitude);
    end if;
    v_previous := v_stop;
  end loop;
  if v_hero.max_task_distance_m is not null and v_route_m > v_hero.max_task_distance_m then
    raise exception 'Task route exceeds your maximum distance' using errcode = '22023';
  end if;
  v_from := v_task.status;
  update public.tasks set assigned_hero_id = auth.uid(), status = 'assigned', version = version + 1
  where id = p_task_id returning * into v_task;
  insert into public.task_events(task_id, actor_id, event_type, from_status, to_status, payload)
  values (p_task_id, auth.uid(), 'status_changed', v_from, 'assigned', '{"booking_mode":"instant"}');
  return v_task;
end $$;

-- Keep quote creation limited to verified online TaskHeroes. A customer cannot
-- accept an expired bid or choose two winners in a race.
drop policy if exists quotes_insert on public.task_quotes;
create policy quotes_insert on public.task_quotes for insert to authenticated
with check (
  hero_id = (select auth.uid()) and status = 'pending' and expires_at > now()
  and exists (select 1 from public.hero_profiles h join public.profiles p on p.id = h.user_id
    where h.user_id = (select auth.uid()) and h.kyc_status = 'approved'
      and h.is_online and p.status = 'active')
  and exists (select 1 from public.tasks t where t.id = task_id and t.booking_mode = 'quote'
    and t.status in ('requested','finding_hero') and t.assigned_hero_id is null
    and (t.expires_at is null or t.expires_at > now()))
);

create or replace function public.accept_task_quote(p_quote_id uuid)
returns public.tasks language plpgsql security definer set search_path = '' as $$
declare v_quote public.task_quotes; v_task public.tasks; v_from public.task_status;
begin
  if auth.uid() is null then raise exception 'Sign in required' using errcode = '28000'; end if;
  -- Read quote id, then lock its task first. All selections serialize on the task.
  select * into v_quote from public.task_quotes where id = p_quote_id;
  if not found then raise exception 'Quote not found' using errcode = 'P0002'; end if;
  select * into v_task from public.tasks where id = v_quote.task_id for update;
  if not found or v_task.customer_id is distinct from auth.uid() then
    raise exception 'Only the customer can select a quote' using errcode = '42501';
  end if;
  select * into v_quote from public.task_quotes where id = p_quote_id for update;
  if v_task.booking_mode <> 'quote' or v_task.status not in ('requested','finding_hero')
    or v_task.assigned_hero_id is not null or v_quote.status <> 'pending'
    or v_quote.expires_at <= now()
    or (v_task.expires_at is not null and v_task.expires_at <= now()) then
    raise exception 'Quote is no longer available' using errcode = '22023';
  end if;
  if not exists (select 1 from public.hero_profiles h join public.profiles p on p.id = h.user_id
      where h.user_id = v_quote.hero_id and h.kyc_status = 'approved'
      and h.is_online and p.status = 'active') then
    raise exception 'TaskHero is unavailable' using errcode = '22023';
  end if;
  if v_task.payment_method = 'online' and not exists (
    select 1 from public.payments p where p.task_id = v_task.id
      and p.kind = 'task_charge' and p.status = 'captured'
      and p.captured_paise >= v_quote.amount_paise
  ) then
    raise exception 'Confirmed payment is required before selection' using errcode = '22023';
  end if;
  v_from := v_task.status;
  update public.task_quotes set status = 'accepted', updated_at = now()
    where id = v_quote.id;
  update public.task_quotes set status = 'rejected', updated_at = now()
    where task_id = v_task.id and id <> v_quote.id and status = 'pending';
  update public.tasks set assigned_hero_id = v_quote.hero_id, status = 'assigned', version = version + 1
    where id = v_task.id returning * into v_task;
  insert into public.task_events(task_id,actor_id,event_type,from_status,to_status,payload)
  values (v_task.id,auth.uid(),'quote_accepted',v_from,'assigned',
    jsonb_build_object('quote_id',v_quote.id,'amount_paise',v_quote.amount_paise));
  insert into public.notifications(user_id,channel,template_key,title,body,data,status)
  values (v_quote.hero_id,'in_app','quote_accepted','Your quote was selected',
    'Open the task to coordinate with your customer',
    jsonb_build_object('task_id',v_task.id,'quote_id',v_quote.id),'sent');
  return v_task;
end $$;
revoke all on function public.accept_task_quote(uuid) from public, anon;
grant execute on function public.accept_task_quote(uuid) to authenticated;

create or replace function private.notify_new_task_quote()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_customer uuid;
begin
  select customer_id into v_customer from public.tasks where id = new.task_id;
  insert into public.notifications(user_id,channel,template_key,title,body,data,status)
  values (v_customer,'in_app','task_quote_received','New TaskHero quote',
    'Review a new offer for your task',jsonb_build_object('task_id',new.task_id,'quote_id',new.id),'sent');
  return new;
end $$;
revoke all on function private.notify_new_task_quote() from public, anon, authenticated;
create trigger task_quote_notify after insert on public.task_quotes
for each row execute function private.notify_new_task_quote();

-- Closing the conversation must also prevent direct API writes.
drop policy if exists messages_insert on public.messages;
create policy messages_insert on public.messages for insert to authenticated
with check (sender_id = (select auth.uid())
  and private.is_conversation_participant(conversation_id)
  and exists (select 1 from public.conversations c join public.tasks t on t.id = c.task_id
    where c.id = conversation_id and c.closed_at is null
      and t.assigned_hero_id is not null
      and t.status not in ('draft','payment_pending','cancelled','expired','failed','refunded')));

create table public.call_sessions (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  customer_id uuid not null references public.profiles(id),
  hero_id uuid not null references public.hero_profiles(user_id),
  caller_id uuid not null references public.profiles(id),
  kind text not null check (kind in ('voice','video')),
  status text not null default 'ringing' check (status in ('ringing','active','ended')),
  created_at timestamptz not null default now(),
  answered_at timestamptz,
  ended_at timestamptz
);
create unique index call_sessions_one_open_per_task on public.call_sessions(task_id)
  where status in ('ringing','active');
create index call_sessions_party_recent on public.call_sessions(customer_id, created_at desc);
create index call_sessions_hero_recent on public.call_sessions(hero_id, created_at desc);

create table public.call_signals (
  id bigint generated always as identity primary key,
  call_id uuid not null references public.call_sessions(id) on delete cascade,
  sender_id uuid not null references public.profiles(id),
  recipient_id uuid not null references public.profiles(id),
  kind text not null check (kind in ('offer','answer','candidate','hangup')),
  payload jsonb not null default '{}'::jsonb check (pg_column_size(payload) <= 32768),
  created_at timestamptz not null default now()
);
create index call_signals_recipient_id_idx on public.call_signals(recipient_id, id);
create index call_signals_call_id_idx on public.call_signals(call_id, id);

create or replace function private.can_access_task_call(p_task_id uuid, p_customer_id uuid, p_hero_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.tasks t where t.id = p_task_id
    and t.customer_id = p_customer_id and t.assigned_hero_id = p_hero_id
    and t.status in ('assigned','accepted','en_route','arrived','started','in_progress','proof_submitted','awaiting_confirmation')
    and (t.payment_method = 'cash' or exists (select 1 from public.payments p
      where p.task_id = t.id and p.kind = 'task_charge' and p.status = 'captured'
        and p.captured_paise > p.refunded_paise)));
$$;
revoke all on function private.can_access_task_call(uuid,uuid,uuid) from public, anon;
grant execute on function private.can_access_task_call(uuid,uuid,uuid) to authenticated;

alter table public.call_sessions enable row level security;
alter table public.call_signals enable row level security;
create policy call_sessions_select on public.call_sessions for select to authenticated using (
  (select auth.uid()) in (customer_id,hero_id)
  and private.can_access_task_call(task_id,customer_id,hero_id));
create policy call_signals_select on public.call_signals for select to authenticated using (
  (select auth.uid()) in (sender_id,recipient_id)
  and exists (select 1 from public.call_sessions c where c.id = call_id
    and c.status in ('ringing','active') and private.can_access_task_call(c.task_id,c.customer_id,c.hero_id)));
create policy call_signals_insert on public.call_signals for insert to authenticated with check (
  sender_id = (select auth.uid()) and sender_id <> recipient_id
  and exists (select 1 from public.call_sessions c where c.id = call_id
    and c.status in ('ringing','active') and sender_id in (c.customer_id,c.hero_id)
    and recipient_id in (c.customer_id,c.hero_id)
    and private.can_access_task_call(c.task_id,c.customer_id,c.hero_id)));
grant select on public.call_sessions,public.call_signals to authenticated;
grant insert(call_id,sender_id,recipient_id,kind,payload) on public.call_signals to authenticated;
grant usage on sequence public.call_signals_id_seq to authenticated;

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
revoke all on function public.start_task_call(uuid,text) from public, anon;
grant execute on function public.start_task_call(uuid,text) to authenticated;

create or replace function public.answer_task_call(p_call_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_call public.call_sessions;
begin
  select * into v_call from public.call_sessions where id = p_call_id for update;
  if not found or v_call.status <> 'ringing' or auth.uid() not in (v_call.customer_id,v_call.hero_id)
    or auth.uid() = v_call.caller_id
    or not private.can_access_task_call(v_call.task_id,v_call.customer_id,v_call.hero_id) then
    raise exception 'Call cannot be answered' using errcode='42501';
  end if;
  update public.call_sessions set status='active',answered_at=now() where id=p_call_id;
end $$;
revoke all on function public.answer_task_call(uuid) from public, anon;
grant execute on function public.answer_task_call(uuid) to authenticated;

create or replace function public.end_task_call(p_call_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_call public.call_sessions;
begin
  select * into v_call from public.call_sessions where id = p_call_id for update;
  if not found or auth.uid() not in (v_call.customer_id,v_call.hero_id) then
    raise exception 'Call not found' using errcode='42501';
  end if;
  update public.call_sessions set status='ended',ended_at=now()
    where id=p_call_id and status in ('ringing','active');
end $$;
revoke all on function public.end_task_call(uuid) from public, anon;
grant execute on function public.end_task_call(uuid) to authenticated;

alter publication supabase_realtime add table public.task_quotes,public.call_sessions,public.call_signals;

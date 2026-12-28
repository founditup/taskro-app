-- Legacy callers omit pricing_status. Manual drafts become reviewable only after submission.
alter table public.tasks add column pricing_status text not null default 'legacy'
  check (pricing_status in ('legacy','collecting','pending','question','offered','rejected','accepted')),
  add constraint manual_pricing_instant check (pricing_status='legacy' or booking_mode='instant'),
  add constraint manual_dispatch_gate check (pricing_status in ('legacy','accepted')
    or (assigned_hero_id is null and status in ('draft','cancelled','expired')));
create policy manual_pricing_initial_state on public.tasks as restrictive for insert to authenticated
  with check (pricing_status in ('legacy','collecting'));

-- Pricing keeps lifecycle status at draft during review. Seal the submitted
-- scope just as leaving draft seals stops and checklist items for legacy tasks.
create function private.guard_manual_scope() returns trigger
language plpgsql security definer set search_path='' as $$
declare state text;
begin
  select pricing_status into state from public.tasks where id=new.task_id for share;
  if state not in ('legacy','collecting') then
    raise exception 'Submitted task scope is closed' using errcode='23514';
  end if;
  return new;
end $$;
revoke all on function private.guard_manual_scope() from public,anon,authenticated;
create trigger manual_stop_scope before insert on public.task_stops
for each row execute function private.guard_manual_scope();
create trigger manual_checklist_scope before insert on public.task_checklist_items
for each row execute function private.guard_manual_scope();
create trigger manual_media_scope before insert on public.task_media
for each row execute function private.guard_manual_scope();

create index tasks_manual_review on public.tasks(pricing_status,created_at)
  where pricing_status in ('pending','question','offered');
create table public.task_pricing_entries (
  id bigint generated always as identity primary key,
  task_id uuid not null references public.tasks(id) on delete cascade,
  actor_id uuid not null references public.profiles(id),
  kind text not null check (kind in ('offer','question','answer','accept','reject')),
  message text check (length(message) between 1 and 2000),
  amount_paise bigint check (amount_paise > 0),
  created_at timestamptz not null default now(),
  check ((kind='offer') = (amount_paise is not null)),
  check (kind not in ('question','answer') or message is not null)
);
create index task_pricing_history on public.task_pricing_entries(task_id,id desc);
alter table public.task_pricing_entries enable row level security;
revoke all on public.task_pricing_entries from public,anon,authenticated;
grant select on public.task_pricing_entries to authenticated;
create policy pricing_history_read on public.task_pricing_entries for select to authenticated
using (private.is_admin(array['operations','finance']::public.admin_role[]) or exists
  (select 1 from public.tasks t where t.id=task_id and t.customer_id=(select auth.uid())));

-- The claim RPC and status transitions both update tasks. Check payment at release
-- and again at assignment, including direct dispatcher writes.
create function private.require_manual_dispatch(t public.tasks) returns void
language plpgsql security definer set search_path='' as $$
begin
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
revoke all on function private.require_manual_dispatch(public.tasks) from public,anon,authenticated;
create function private.guard_manual_task() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if old.pricing_status='accepted' and
    (new.pricing_status,new.customer_budget_paise,new.payment_method,new.currency,new.customer_id)
      is distinct from
    (old.pricing_status,old.customer_budget_paise,old.payment_method,old.currency,old.customer_id) then
    raise exception 'Accepted task terms are immutable' using errcode='23514';
  end if;
  if (new.status is distinct from old.status and new.status in ('requested','finding_hero','assigned'))
    or (new.assigned_hero_id is distinct from old.assigned_hero_id and new.assigned_hero_id is not null) then
    perform private.require_manual_dispatch(new);
  end if;
  return new;
end $$;
revoke all on function private.guard_manual_task() from public,anon,authenticated;
create trigger manual_task_dispatch before update on public.tasks
for each row when (old.pricing_status <> 'legacy') execute function private.guard_manual_task();

create function private.check_manual_dispatch() returns trigger
language plpgsql security definer set search_path='' as $$
declare t public.tasks;
begin
  select * into strict t from public.tasks where id=new.task_id for share;
  perform private.require_manual_dispatch(t);
  return new;
end $$;
create trigger assignment_manual_dispatch before insert or update of task_id on public.task_assignments
for each row execute function private.check_manual_dispatch();
create trigger quote_manual_dispatch before insert or update of task_id on public.task_quotes
for each row execute function private.check_manual_dispatch();

create function public.submit_manual_pricing(p_task_id uuid) returns public.tasks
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
  update public.tasks set pricing_status='pending',version=version+1 where id=t.id returning * into t;
  return t;
end $$;

create function public.admin_price_task(p_task_id uuid,p_expected_version integer,p_amount_paise bigint,p_message text default null)
returns public.tasks language plpgsql security definer set search_path='' as $$
declare t public.tasks;
begin
  if not private.is_admin(array['operations','finance']::public.admin_role[]) then
    raise exception 'Pricing administrator required' using errcode='42501';
  end if;
  select * into t from public.tasks where id=p_task_id for update;
  if not found or t.status <> 'draft' or t.pricing_status not in ('pending','offered','question','rejected')
    or t.expires_at <= clock_timestamp() then raise exception 'Task unavailable for pricing' using errcode='22023'; end if;
  if p_expected_version is distinct from t.version then
    raise exception 'Task version conflict' using errcode='40001';
  end if;
  if t.payment_method='cash' and p_amount_paise < 5000 then
    raise exception 'Cash price must be at least 5000 paise' using errcode='22023';
  end if;
  insert into public.task_pricing_entries(task_id,actor_id,kind,message,amount_paise)
  values (t.id,auth.uid(),case when p_amount_paise is null then 'question' else 'offer' end,
    nullif(trim(p_message),''),p_amount_paise);
  update public.tasks set pricing_status=case when p_amount_paise is null then 'question' else 'offered' end,
    version=version+1 where id=t.id returning * into t;
  return t;
end $$;

create function public.respond_task_price(p_task_id uuid,p_entry_id bigint,p_action text,p_message text default null)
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
      status=case when payment_method='cash' then 'requested' else 'payment_pending' end::public.task_status,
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
revoke all on function private.check_manual_dispatch() from public,anon,authenticated;
revoke all on function public.submit_manual_pricing(uuid),public.admin_price_task(uuid,integer,bigint,text),
  public.respond_task_price(uuid,bigint,text,text) from public,anon;
grant execute on function public.submit_manual_pricing(uuid),public.admin_price_task(uuid,integer,bigint,text),
  public.respond_task_price(uuid,bigint,text,text) to authenticated;

create function private.check_manual_charge() returns trigger
language plpgsql security definer set search_path='' as $$
declare t public.tasks;
begin
  select * into t from public.tasks where id=new.task_id for share;
  if t.pricing_status <> 'legacy' and
    (t.pricing_status <> 'accepted' or t.payment_method <> 'online'
     or new.payer_id <> t.customer_id or new.currency <> t.currency
     or new.amount_paise is distinct from t.customer_budget_paise
     or (new.status='captured' and new.captured_paise is distinct from t.customer_budget_paise)) then
    raise exception 'Task charge must match the accepted offer' using errcode='23514';
  end if;
  return new;
end $$;
revoke all on function private.check_manual_charge() from public,anon,authenticated;
create trigger manual_task_charge before insert or update on public.payments
for each row when (new.kind='task_charge' and new.task_id is not null)
execute function private.check_manual_charge();

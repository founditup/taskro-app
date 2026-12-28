-- Keep operations approval and manual payment verification; preserve an explicit UPI choice.
begin;
-- Preserve the previously effective cash default for clients which omit the choice.
alter table public.tasks alter column payment_method set default 'cash';

create or replace function private.guard_task_approval() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if TG_OP='INSERT' then
    -- Customer-supplied values must never opt out of review.
    new.approval_required := true;
    new.approval_status := 'pending';
    new.approved_at := null;
    new.approved_by := null;
    new.approval_requested_at := null;
    if new.payment_method not in ('cash','online') then
      raise exception 'Choose cash or manual UPI' using errcode='22023';
    end if;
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
    if new.approval_required and new.payment_method is distinct from old.payment_method
      and (old.approval_requested_at is not null or old.pricing_status not in ('legacy','collecting')) then
      raise exception 'Submitted payment method is immutable' using errcode='23514';
    end if;
  end if;
  if new.approval_required and new.approval_status <> 'approved'
    and (new.status not in ('draft','cancelled','expired') or new.assigned_hero_id is not null) then
    raise exception 'Admin approval required before dispatch' using errcode='23514';
  end if;
  return new;
end $$;

create or replace function private.require_manual_dispatch(t public.tasks) returns void
language plpgsql security definer set search_path='' as $$
begin
  if t.approval_required then
    if t.approval_status <> 'approved' then raise exception 'Admin approval required' using errcode='23514'; end if;
    if t.payment_method='cash' then return; end if;
  elsif t.pricing_status='legacy' then return;
  end if;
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
  if t.payment_method='online' and (t.pricing_status<>'accepted' or t.customer_budget_paise is null or t.customer_budget_paise<=0) then
    raise exception 'Customer must accept a positive task price before UPI approval' using errcode='22023';
  end if;
  update public.tasks set approval_status='approved',approved_at=now(),approved_by=auth.uid(),
    approval_requested_at=coalesce(approval_requested_at,now()),
    pricing_status=case when pricing_status='legacy' then 'legacy' else 'accepted' end,
    status=case when payment_method='online' then 'payment_pending' else 'requested' end::public.task_status,
    cash_reconciliation_status=case when payment_method='cash' then 'expected' else 'not_applicable' end::public.cash_reconciliation_status,version=version+1
    where id=t.id returning * into t;
  insert into public.task_events(task_id,actor_id,event_type,from_status,to_status,payload)
  values(t.id,auth.uid(),'status_changed','draft',t.status,
    jsonb_build_object('approval_status','approved','message',nullif(trim(p_message),'')));
  insert into public.notifications(user_id,channel,template_key,title,body,data,status,deduplication_key)
  values(t.customer_id,'in_app','task_approved','Your task is approved',case when t.payment_method='online' then 'Open Get Help Payments to pay the approved amount using the company UPI details' else 'Your task is now available to TaskHeroes' end,
    jsonb_build_object('task_id',t.id),'sent','approved-task:'||t.id::text)
  on conflict(user_id,channel,deduplication_key) where deduplication_key is not null do nothing;
  return t;
end $$;
notify pgrst,'reload schema';
commit;

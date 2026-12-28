-- Cash bookings require a visible amount before any TaskHero can accept them.
alter table public.tasks add constraint cash_booking_offer_required check (
  payment_method <> 'cash' or status = 'draft' or customer_budget_paise >= 5000
);

create or replace function public.submit_cash_task(p_task_id uuid)
returns public.tasks language plpgsql security definer set search_path = '' as $$
declare v_task public.tasks;
begin
  select * into v_task from public.tasks where id = p_task_id for update;
  if not found or v_task.customer_id is distinct from auth.uid() then
    raise exception 'Task not found' using errcode = '42501';
  end if;
  if v_task.status <> 'draft' or v_task.payment_method <> 'cash' then
    raise exception 'Only a cash draft can be submitted' using errcode = '22023';
  end if;
  if v_task.customer_budget_paise is null or v_task.customer_budget_paise < 5000 then
    raise exception 'Cash offer must be at least 50 rupees' using errcode = '22023';
  end if;
  if not exists (select 1 from public.task_stops where task_id = p_task_id) then
    raise exception 'Task location is required' using errcode = '22023';
  end if;
  update public.tasks
  set status = 'requested', cash_reconciliation_status = 'expected', version = version + 1
  where id = p_task_id returning * into v_task;
  insert into public.task_events(task_id, actor_id, event_type, from_status, to_status, payload)
  values (p_task_id, auth.uid(), 'status_changed', 'draft', 'requested',
          jsonb_build_object('payment_method', 'cash', 'offer_paise', v_task.customer_budget_paise));
  return v_task;
end $$;
revoke all on function public.submit_cash_task(uuid) from public, anon;
grant execute on function public.submit_cash_task(uuid) to authenticated;

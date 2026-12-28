-- Live application workflows. No sample customers, workers, or bookings.
grant usage on schema private to authenticated;
revoke all on function public.transition_task_status(uuid, public.task_status, integer, jsonb) from anon;

create or replace function private.create_account_profile()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_name text := trim(coalesce(new.raw_user_meta_data->>'full_name', ''));
  v_phone text := coalesce(new.raw_user_meta_data->>'phone', '');
  v_role public.platform_role := case when new.raw_user_meta_data->>'role' = 'hero' then 'hero'::public.platform_role else 'customer'::public.platform_role end;
begin
  if length(v_name) < 2 or length(v_name) > 120 then
    raise exception 'A valid name is required';
  end if;
  if v_phone !~ '^\+91[6-9][0-9]{9}$' then
    raise exception 'A valid Indian phone number is required';
  end if;
  insert into public.profiles (id, role, status, full_name, phone)
  values (new.id, v_role, 'active', v_name, v_phone);
  if v_role = 'hero' then
    insert into public.hero_profiles (user_id) values (new.id);
  end if;
  return new;
end $$;
revoke all on function private.create_account_profile() from public, anon, authenticated;
drop trigger if exists on_auth_user_created_taskro on auth.users;
create trigger on_auth_user_created_taskro after insert on auth.users
for each row execute function private.create_account_profile();

-- Reference catalog is real platform configuration, not activity data.
insert into public.categories (slug, name, description, sort_order, requires_kyc)
values
 ('pickup', '{"en":"Pickup & Drop"}', '{"en":"Parcels, keys and documents"}', 10, false),
 ('shopping', '{"en":"Shopping & Drop"}', '{"en":"Groceries and essentials"}', 20, false),
 ('assistant', '{"en":"Personal Assistant"}', '{"en":"Queues, errands and appointments"}', 30, false),
 ('custom', '{"en":"Custom Task"}', '{"en":"Tell us what you need"}', 40, false),
 ('cleaning', '{"en":"Home Cleaning"}', '{"en":"Trusted local cleaners"}', 50, true),
 ('plumbing', '{"en":"Plumbing"}', '{"en":"Repairs and installations"}', 60, true),
 ('electrician', '{"en":"Electrician"}', '{"en":"Electrical repairs and installations"}', 70, true),
 ('beauty', '{"en":"Beauty & Grooming"}', '{"en":"Local beauty professionals"}', 80, true)
on conflict (slug) do nothing;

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
  if not exists (select 1 from public.task_stops where task_id = p_task_id) then
    raise exception 'Task location is required' using errcode = '22023';
  end if;
  update public.tasks
  set status = 'requested', cash_reconciliation_status = 'expected', version = version + 1
  where id = p_task_id returning * into v_task;
  insert into public.task_events(task_id, actor_id, event_type, from_status, to_status, payload)
  values (p_task_id, auth.uid(), 'status_changed', 'draft', 'requested', '{"payment_method":"cash"}');
  return v_task;
end $$;
revoke all on function public.submit_cash_task(uuid) from public, anon;
grant execute on function public.submit_cash_task(uuid) to authenticated;

create or replace function public.claim_task(p_task_id uuid)
returns public.tasks language plpgsql security definer set search_path = '' as $$
declare v_task public.tasks; v_from public.task_status;
begin
  if not exists (
    select 1 from public.hero_profiles h join public.profiles p on p.id = h.user_id
    where h.user_id = auth.uid() and p.status = 'active' and h.is_online
      and h.kyc_status = 'approved'
  ) then
    raise exception 'TaskHero verification and online availability required' using errcode = '42501';
  end if;
  select * into v_task from public.tasks where id = p_task_id for update;
  if not found or v_task.status not in ('requested', 'finding_hero') or v_task.assigned_hero_id is not null then
    raise exception 'Task is no longer available' using errcode = '22023';
  end if;
  v_from := v_task.status;
  update public.tasks set assigned_hero_id = auth.uid(), status = 'assigned', version = version + 1
  where id = p_task_id returning * into v_task;
  insert into public.task_events(task_id, actor_id, event_type, from_status, to_status, payload)
  values (p_task_id, auth.uid(), 'status_changed', v_from, 'assigned', '{}');
  return v_task;
end $$;
revoke all on function public.claim_task(uuid) from public, anon;
grant execute on function public.claim_task(uuid) to authenticated;

create policy categories_read_catalog on public.categories for select to anon using (is_active);
grant select on public.categories to anon;

create index if not exists task_events_actor_idx on public.task_events(actor_id);
create index if not exists task_proofs_submitter_idx on public.task_proofs(submitted_by);

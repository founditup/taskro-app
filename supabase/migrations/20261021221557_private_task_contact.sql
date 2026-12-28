-- Row-level profile access exposes other columns, including phone. Give the
-- assigned TaskHero only the customer display name required for chat.
drop policy if exists profiles_assigned_customer_select on public.profiles;

create or replace function public.task_customer_display(p_task_id uuid)
returns text language plpgsql stable security definer set search_path = '' as $$
declare v_name text;
begin
  if auth.uid() is null then raise exception 'Sign in required' using errcode='28000'; end if;
  select p.full_name into v_name from public.tasks t
    join public.profiles p on p.id = t.customer_id
    where t.id = p_task_id and t.assigned_hero_id = auth.uid()
      and t.status not in ('draft','payment_pending','cancelled','expired','failed','refunded');
  if not found then raise exception 'Task customer unavailable' using errcode='42501'; end if;
  return v_name;
end $$;
revoke all on function public.task_customer_display(uuid) from public,anon;
grant execute on function public.task_customer_display(uuid) to authenticated;

drop function private.is_assigned_customer(uuid);

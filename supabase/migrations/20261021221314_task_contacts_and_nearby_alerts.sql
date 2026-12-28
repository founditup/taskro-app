-- Assigned workers may identify their own customer in task chat, but not browse
-- other customer profiles.
create or replace function private.is_assigned_customer(p_customer_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.tasks t
    where t.customer_id = p_customer_id and t.assigned_hero_id = (select auth.uid())
      and t.status not in ('draft','payment_pending','cancelled','expired','failed','refunded'));
$$;
revoke all on function private.is_assigned_customer(uuid) from public,anon;
grant execute on function private.is_assigned_customer(uuid) to authenticated;
create policy profiles_assigned_customer_select on public.profiles for select to authenticated
using (private.is_assigned_customer(id));

-- In-app order alerts use the worker's chosen work base, or a recent GPS fix.
-- The alert contains only the task ID: exact customer stop pins remain guarded.
create or replace function private.notify_nearby_heroes()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status <> 'requested' or old.status = new.status or new.assigned_hero_id is not null then
    return new;
  end if;
  insert into public.notifications
    (user_id,channel,template_key,title,body,data,status,deduplication_key)
  select h.user_id,'in_app','nearby_task','New nearby task',
    'A customer request is available in your work area',
    jsonb_build_object('task_id',new.id),'sent','nearby-task:' || new.id::text
  from public.hero_profiles h
  join public.profiles p on p.id = h.user_id and p.status = 'active'
  join lateral (select s.latitude,s.longitude from public.task_stops s
    where s.task_id = new.id order by s.sequence_no limit 1) stop on true
  left join lateral (select a.latitude,a.longitude from public.addresses a
    where a.user_id = h.user_id and a.business_id is null
      and a.label = 'TaskHero work base'
    order by a.created_at desc limit 1) base on true
  left join lateral (select l.latitude,l.longitude from public.hero_locations l
    where l.hero_id = h.user_id and l.received_at >= now() - interval '15 minutes'
    order by l.received_at desc limit 1) gps on true
  where h.is_online and h.kyc_status = 'approved'
    and coalesce(base.latitude,gps.latitude) is not null
    and private.taskro_distance_m(
      coalesce(base.latitude,gps.latitude),coalesce(base.longitude,gps.longitude),
      stop.latitude,stop.longitude) <= h.service_radius_m
  on conflict (user_id,channel,deduplication_key) where deduplication_key is not null do nothing;
  return new;
end $$;
revoke all on function private.notify_nearby_heroes() from public,anon,authenticated;
create trigger tasks_nearby_hero_alert after update of status on public.tasks
for each row execute function private.notify_nearby_heroes();

-- Only coarse coordinates, never customer contact or full address, are visible before assignment.
create or replace function public.available_task_stop_coordinates()
returns table(task_id uuid, sequence_no smallint, latitude numeric, longitude numeric)
language sql stable security definer set search_path = '' as $$
  select s.task_id, s.sequence_no, s.latitude, s.longitude
  from public.task_stops s
  join public.tasks t on t.id = s.task_id
  where t.status in ('requested', 'finding_hero')
    and t.assigned_hero_id is null
    and (t.expires_at is null or t.expires_at > now())
    and exists (
      select 1 from public.hero_profiles h
      join public.profiles p on p.id = h.user_id
      where h.user_id = (select auth.uid()) and h.is_online
        and h.kyc_status = 'approved' and p.status = 'active'
    );
$$;
revoke all on function public.available_task_stop_coordinates() from public, anon;
grant execute on function public.available_task_stop_coordinates() to authenticated;

create or replace function private.taskro_distance_m(lat1 numeric, lon1 numeric, lat2 numeric, lon2 numeric)
returns double precision language sql immutable set search_path = '' as $$
  select 12742000.0 * asin(least(1.0, sqrt(
    power(sin(radians((lat2 - lat1)::double precision) / 2), 2) +
    cos(radians(lat1::double precision)) * cos(radians(lat2::double precision)) *
    power(sin(radians((lon2 - lon1)::double precision) / 2), 2)
  )));
$$;
revoke all on function private.taskro_distance_m(numeric,numeric,numeric,numeric) from public, anon, authenticated;

drop function public.claim_task(uuid);
create function public.claim_task(p_task_id uuid, p_latitude numeric, p_longitude numeric)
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
  if not found or v_task.status not in ('requested', 'finding_hero')
     or v_task.assigned_hero_id is not null or
     (v_task.expires_at is not null and v_task.expires_at <= now()) then
    raise exception 'Task is no longer available' using errcode = '22023';
  end if;
  select * into v_first from public.task_stops where task_id = p_task_id order by sequence_no limit 1;
  if not found or v_first.latitude is null or v_first.longitude is null then
    raise exception 'Task location is not available' using errcode = '22023';
  end if;
  if private.taskro_distance_m(p_latitude,p_longitude,v_first.latitude,v_first.longitude) > v_hero.service_radius_m then
    raise exception 'Task is outside your service radius' using errcode = '22023';
  end if;
  for v_stop in select * from public.task_stops where task_id = p_task_id order by sequence_no loop
    if v_stop.latitude is null or v_stop.longitude is null then
      raise exception 'Task route is incomplete' using errcode = '22023';
    end if;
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
  values (p_task_id, auth.uid(), 'status_changed', v_from, 'assigned', '{}');
  return v_task;
end $$;
revoke all on function public.claim_task(uuid,numeric,numeric) from public, anon;
grant execute on function public.claim_task(uuid,numeric,numeric) to authenticated;

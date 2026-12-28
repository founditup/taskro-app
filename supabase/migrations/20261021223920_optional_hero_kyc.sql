-- Identity documents are optional. Keep approval and the verified badge separate
-- from eligibility to go online, discover work, bid, claim or connect.
drop policy hero_profiles_update on public.hero_profiles;
create policy hero_profiles_update on public.hero_profiles for update to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()) and exists (
  select 1 from public.profiles p where p.id = user_id
    and p.role = 'hero' and p.status = 'active'));

drop policy tasks_select on public.tasks;
create policy tasks_select on public.tasks for select to authenticated
using (customer_id = (select auth.uid()) or assigned_hero_id = (select auth.uid())
  or private.is_admin(null)
  or (status in ('requested','finding_hero') and exists (
    select 1 from public.hero_profiles h join public.profiles p on p.id = h.user_id
    where h.user_id = (select auth.uid()) and h.is_online
      and p.role = 'hero' and p.status = 'active'))
  or (business_id is not null and private.is_business_member(business_id)));

drop policy quotes_insert on public.task_quotes;
create policy quotes_insert on public.task_quotes for insert to authenticated
with check (hero_id = (select auth.uid()) and status = 'pending' and expires_at > now()
  and exists (select 1 from public.hero_profiles h join public.profiles p on p.id = h.user_id
    where h.user_id = (select auth.uid()) and h.is_online
      and p.role = 'hero' and p.status = 'active')
  and exists (select 1 from public.tasks t where t.id = task_id
    and t.booking_mode = 'quote' and t.status in ('requested','finding_hero')
    and t.assigned_hero_id is null
    and (t.expires_at is null or t.expires_at > now())));

drop policy hero_connections_request on public.hero_connections;
create policy hero_connections_request on public.hero_connections for insert to authenticated
with check (customer_id = (select auth.uid()) and requested_by = (select auth.uid())
  and status = 'pending'
  and exists (select 1 from public.profiles p where p.id = customer_id
    and p.role = 'customer' and p.status = 'active')
  and exists (select 1 from public.hero_profiles h join public.profiles p on p.id = h.user_id
    where h.user_id = hero_id and p.role = 'hero' and p.status = 'active'));

drop policy task_media_select on public.task_media;
create policy task_media_select on public.task_media for select to authenticated
using (exists (select 1 from public.tasks t where t.id = task_id
  and (t.customer_id = (select auth.uid()) or t.assigned_hero_id = (select auth.uid())
    or private.is_admin(array['support','operations']::public.admin_role[])
    or (t.status in ('requested','finding_hero') and exists (
      select 1 from public.hero_profiles h join public.profiles p on p.id = h.user_id
      where h.user_id = (select auth.uid()) and h.is_online
        and p.role = 'hero' and p.status = 'active')))));

create or replace function public.available_task_stop_coordinates()
returns table(task_id uuid, sequence_no smallint, latitude numeric, longitude numeric)
language sql stable security definer set search_path = '' as $$
  select s.task_id, s.sequence_no, s.latitude, s.longitude
  from public.task_stops s join public.tasks t on t.id = s.task_id
  where t.status in ('requested','finding_hero') and t.assigned_hero_id is null
    and (t.expires_at is null or t.expires_at > now())
    and exists (select 1 from public.hero_profiles h join public.profiles p on p.id = h.user_id
      where h.user_id = (select auth.uid()) and h.is_online
        and p.role = 'hero' and p.status = 'active');
$$;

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
  insert into public.task_events(task_id,actor_id,event_type,from_status,to_status,payload)
  values (p_task_id,auth.uid(),'status_changed',v_from,'assigned','{"booking_mode":"instant"}');
  return v_task;
end $$;

create or replace function public.accept_task_quote(p_quote_id uuid)
returns public.tasks language plpgsql security definer set search_path = '' as $$
declare v_quote public.task_quotes; v_task public.tasks; v_from public.task_status;
begin
  if auth.uid() is null then raise exception 'Sign in required' using errcode = '28000'; end if;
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
      where h.user_id = v_quote.hero_id and h.is_online
        and p.role = 'hero' and p.status = 'active') then
    raise exception 'TaskHero is unavailable' using errcode = '22023';
  end if;
  if v_task.payment_method = 'online' and not exists (
    select 1 from public.payments p where p.task_id = v_task.id
      and p.kind = 'task_charge' and p.status = 'captured'
      and p.captured_paise >= v_quote.amount_paise) then
    raise exception 'Confirmed payment is required before selection' using errcode = '22023';
  end if;
  v_from := v_task.status;
  update public.task_quotes set status = 'accepted', updated_at = now() where id = v_quote.id;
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
  join public.profiles p on p.id = h.user_id and p.role = 'hero' and p.status = 'active'
  join lateral (select s.latitude,s.longitude from public.task_stops s
    where s.task_id = new.id order by s.sequence_no limit 1) stop on true
  left join lateral (select a.latitude,a.longitude from public.addresses a
    where a.user_id = h.user_id and a.business_id is null and a.label = 'TaskHero work base'
    order by a.created_at desc limit 1) base on true
  left join lateral (select l.latitude,l.longitude from public.hero_locations l
    where l.hero_id = h.user_id and l.received_at >= now() - interval '15 minutes'
    order by l.received_at desc limit 1) gps on true
  where h.is_online and coalesce(base.latitude,gps.latitude) is not null
    and private.taskro_distance_m(
      coalesce(base.latitude,gps.latitude),coalesce(base.longitude,gps.longitude),
      stop.latitude,stop.longitude) <= h.service_radius_m
  on conflict (user_id,channel,deduplication_key) where deduplication_key is not null do nothing;
  return new;
end $$;

-- Legacy category metadata must not silently reintroduce mandatory KYC.
alter table public.categories alter column requires_kyc set default false;
update public.categories set requires_kyc = false where requires_kyc;
create or replace function public.admin_save_category(
  p_id uuid, p_slug text, p_name text, p_description text,
  p_active boolean, p_requires_kyc boolean, p_sort_order integer
) returns public.categories language plpgsql security definer set search_path = '' as $$
declare v_category public.categories;
begin
  if not private.is_admin(array['operations']::public.admin_role[]) then
    raise exception 'Operations administrator required' using errcode = '42501';
  end if;
  if p_slug !~ '^[a-z0-9-]{2,60}$' or length(trim(coalesce(p_name, ''))) not between 2 and 100 then
    raise exception 'Invalid category slug or name' using errcode = '22023';
  end if;
  if p_id is null then
    insert into public.categories(slug,name,description,is_active,requires_kyc,sort_order)
    values(p_slug,jsonb_build_object('en',trim(p_name)),jsonb_build_object('en',trim(coalesce(p_description,''))),
           p_active,false,p_sort_order)
    on conflict (slug) do update set name=excluded.name,description=excluded.description,
      is_active=excluded.is_active,requires_kyc=false,sort_order=excluded.sort_order
    returning * into v_category;
  else
    update public.categories set slug=p_slug,name=jsonb_build_object('en',trim(p_name)),
      description=jsonb_build_object('en',trim(coalesce(p_description,''))),
      is_active=p_active,requires_kyc=false,sort_order=p_sort_order
    where id=p_id returning * into v_category;
    if not found then raise exception 'Category not found' using errcode='P0002'; end if;
  end if;
  return v_category;
end $$;

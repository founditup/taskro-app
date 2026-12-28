-- Privileged operational decisions stay on the server and are audited.
create or replace function public.admin_review_hero(p_hero_id uuid, p_status public.kyc_status)
returns public.hero_profiles language plpgsql security definer set search_path = '' as $$
declare v_hero public.hero_profiles;
begin
  if not private.is_admin(array['kyc','operations']::public.admin_role[]) then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if p_status not in ('approved','rejected','pending') then
    raise exception 'Invalid review status' using errcode = '22023';
  end if;
  update public.hero_profiles
  set kyc_status = p_status, verification_badge = (p_status = 'approved')
  where user_id = p_hero_id returning * into v_hero;
  if not found then raise exception 'TaskHero not found' using errcode = 'P0002'; end if;
  insert into public.notifications(user_id, channel, template_key, title, body)
  values (p_hero_id, 'in_app', 'hero_review', 'Verification update',
          case when p_status = 'approved' then 'Your TaskHero profile is approved.'
               when p_status = 'rejected' then 'Your TaskHero verification needs attention.'
               else 'Your verification is under review.' end);
  return v_hero;
end $$;
revoke all on function public.admin_review_hero(uuid, public.kyc_status) from public, anon;
grant execute on function public.admin_review_hero(uuid, public.kyc_status) to authenticated;

create or replace function public.admin_review_provider(p_provider_id uuid, p_status public.review_status, p_notes text default null)
returns public.service_provider_profiles language plpgsql security definer set search_path = '' as $$
declare v_provider public.service_provider_profiles;
begin
  if not private.is_admin(array['operations']::public.admin_role[]) then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if p_status not in ('approved','rejected','suspended','under_review') then
    raise exception 'Invalid review status' using errcode = '22023';
  end if;
  update public.service_provider_profiles
  set review_status = p_status, reviewed_at = now(), reviewed_by = auth.uid(),
      review_notes = nullif(trim(coalesce(p_notes, '')), ''),
      published_at = case when p_status = 'approved' then coalesce(published_at, now()) else null end
  where id = p_provider_id returning * into v_provider;
  if not found then raise exception 'Provider not found' using errcode = 'P0002'; end if;
  insert into public.notifications(user_id, channel, template_key, title, body)
  values (v_provider.owner_id, 'in_app', 'provider_review', 'Business profile update',
          'Your business profile is ' || replace(p_status::text, '_', ' ') || '.');
  return v_provider;
end $$;
revoke all on function public.admin_review_provider(uuid, public.review_status, text) from public, anon;
grant execute on function public.admin_review_provider(uuid, public.review_status, text) to authenticated;

create or replace function public.admin_set_ticket_status(p_ticket_id uuid, p_status public.ticket_status)
returns public.support_tickets language plpgsql security definer set search_path = '' as $$
declare v_ticket public.support_tickets;
begin
  if not private.is_admin(array['support','operations']::public.admin_role[]) then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  update public.support_tickets
  set status = p_status, assigned_admin_id = auth.uid(),
      resolved_at = case when p_status in ('resolved','closed') then now() else null end
  where id = p_ticket_id returning * into v_ticket;
  if not found then raise exception 'Ticket not found' using errcode = 'P0002'; end if;
  return v_ticket;
end $$;
revoke all on function public.admin_set_ticket_status(uuid, public.ticket_status) from public, anon;
grant execute on function public.admin_set_ticket_status(uuid, public.ticket_status) to authenticated;

-- Prevent a profile owner from approving their own provider listing.
create or replace function private.protect_provider_review_fields()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if private.is_admin(array['operations']::public.admin_role[]) then return new; end if;
  if new.owner_id is distinct from old.owner_id
     or new.reviewed_by is distinct from old.reviewed_by
     or new.reviewed_at is distinct from old.reviewed_at
     or new.review_notes is distinct from old.review_notes
     or new.published_at is distinct from old.published_at
     or new.review_status not in ('draft','submitted') then
    raise exception 'Review fields can only be changed by operations' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists protect_provider_review_fields on public.service_provider_profiles;
create trigger protect_provider_review_fields before update on public.service_provider_profiles
for each row execute function private.protect_provider_review_fields();

-- Email-first accounts no longer require a mobile number. Preserve validation
-- for legacy phone-backed accounts that still supply a phone in metadata.
create or replace function private.create_account_profile()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_name text := trim(coalesce(new.raw_user_meta_data->>'full_name', ''));
  v_phone text := nullif(trim(coalesce(new.raw_user_meta_data->>'phone', '')), '');
  v_role public.platform_role := case when new.raw_user_meta_data->>'role' = 'hero' then 'hero'::public.platform_role else 'customer'::public.platform_role end;
begin
  if length(v_name) < 2 or length(v_name) > 120 then
    raise exception 'A valid name is required';
  end if;
  if v_phone is not null and v_phone !~ '^\+91[6-9][0-9]{9}$' then
    raise exception 'A valid Indian phone number is required when supplied';
  end if;
  insert into public.profiles (id, role, status, full_name, phone)
  values (new.id, v_role, 'active', v_name, v_phone);
  if v_role = 'hero' then
    insert into public.hero_profiles (user_id) values (new.id);
  end if;
  return new;
end $$;
revoke all on function private.create_account_profile() from public, anon, authenticated;

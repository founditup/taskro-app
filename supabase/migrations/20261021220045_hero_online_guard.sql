-- An unverified TaskHero must not appear available for customer requests.
update public.hero_profiles
set is_online = false
where is_online and kyc_status <> 'approved';

drop policy hero_profiles_update on public.hero_profiles;
create policy hero_profiles_update on public.hero_profiles for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid())
    and (not is_online or kyc_status = 'approved'));

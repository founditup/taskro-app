-- KYC reviewers may see only KYC tickets and their private documents.
drop policy tickets_select on public.support_tickets;
create policy tickets_select on public.support_tickets for select to authenticated using (
  requester_id=(select auth.uid())
  or private.is_admin(array['support','operations']::public.admin_role[])
  or (category='kyc' and private.is_admin(array['kyc']::public.admin_role[]))
);
drop policy storage_kyc_select on storage.objects;
create policy storage_kyc_select on storage.objects for select to authenticated using (
  bucket_id='kyc' and (
    (storage.foldername(name))[1]=(select auth.uid())::text
    or private.is_admin(array['kyc','operations']::public.admin_role[])
  )
);

create or replace function private.kyc_document_path(p_description text)
returns text language plpgsql immutable set search_path = '' as $$
begin
  return p_description::jsonb->'document'->>'path';
exception when others then return null;
end $$;
revoke all on function private.kyc_document_path(text) from public,anon,authenticated;

create or replace function public.admin_review_hero(p_hero_id uuid, p_status public.kyc_status)
returns public.hero_profiles language plpgsql security definer set search_path = '' as $$
declare v_hero public.hero_profiles;
begin
  if not private.is_admin(array['kyc','operations']::public.admin_role[]) then
    raise exception 'Administrator access required' using errcode='42501';
  end if;
  if p_status not in ('approved','rejected','pending') then
    raise exception 'Invalid review status' using errcode='22023';
  end if;
  if p_status='approved' and not exists (
    select 1 from public.support_tickets t
    join storage.objects o on o.bucket_id='kyc' and o.name=private.kyc_document_path(t.description)
    where t.requester_id=p_hero_id and t.category='kyc'
      and o.name like p_hero_id::text || '/%'
  ) then
    raise exception 'Review an uploaded KYC document before approval' using errcode='22023';
  end if;
  update public.hero_profiles
  set kyc_status=p_status, verification_badge=(p_status='approved')
  where user_id=p_hero_id returning * into v_hero;
  if not found then raise exception 'TaskHero not found' using errcode='P0002'; end if;
  insert into public.notifications(user_id,channel,template_key,title,body)
  values (p_hero_id,'in_app','hero_review','Verification update',
    case when p_status='approved' then 'Your TaskHero profile is approved.'
         when p_status='rejected' then 'Your TaskHero verification needs attention.'
         else 'Your verification is under review.' end);
  return v_hero;
end $$;
revoke all on function public.admin_review_hero(uuid,public.kyc_status) from public,anon;
grant execute on function public.admin_review_hero(uuid,public.kyc_status) to authenticated;

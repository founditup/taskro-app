-- The admin console can create or update a catalog category by its stable slug.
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
           p_active,p_requires_kyc,p_sort_order)
    on conflict (slug) do update set name=excluded.name,description=excluded.description,
      is_active=excluded.is_active,requires_kyc=excluded.requires_kyc,sort_order=excluded.sort_order
    returning * into v_category;
  else
    update public.categories set slug=p_slug,name=jsonb_build_object('en',trim(p_name)),
      description=jsonb_build_object('en',trim(coalesce(p_description,''))),
      is_active=p_active,requires_kyc=p_requires_kyc,sort_order=p_sort_order
    where id=p_id returning * into v_category;
    if not found then raise exception 'Category not found' using errcode='P0002'; end if;
  end if;
  return v_category;
end $$;
revoke all on function public.admin_save_category(uuid,text,text,text,boolean,boolean,integer) from public,anon;
grant execute on function public.admin_save_category(uuid,text,text,text,boolean,boolean,integer) to authenticated;

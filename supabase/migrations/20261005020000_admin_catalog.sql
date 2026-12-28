-- Admin-managed catalog and cash pricing configuration.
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
           p_active,p_requires_kyc,p_sort_order) returning * into v_category;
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

create or replace function public.admin_save_pricing_rule(
  p_id uuid, p_name text, p_category_id uuid, p_city text,
  p_base_fee_paise bigint, p_per_km_paise bigint, p_per_minute_paise bigint,
  p_minimum_fee_paise bigint, p_platform_fee_bps integer, p_active boolean
) returns public.pricing_rules language plpgsql security definer set search_path = '' as $$
declare v_rule public.pricing_rules;
begin
  if not private.is_admin(array['finance','operations']::public.admin_role[]) then
    raise exception 'Finance or operations administrator required' using errcode='42501';
  end if;
  if length(trim(coalesce(p_name,''))) not between 2 and 100
     or least(p_base_fee_paise,p_per_km_paise,p_per_minute_paise,p_minimum_fee_paise) < 0
     or p_platform_fee_bps not between 0 and 10000 then
    raise exception 'Invalid pricing values' using errcode='22023';
  end if;
  if p_id is null then
    insert into public.pricing_rules(name,category_id,city,base_fee_paise,per_km_paise,
       per_minute_paise,minimum_fee_paise,platform_fee_bps,is_active,created_by)
    values(trim(p_name),p_category_id,nullif(trim(coalesce(p_city,'')),''),p_base_fee_paise,
       p_per_km_paise,p_per_minute_paise,p_minimum_fee_paise,p_platform_fee_bps,p_active,auth.uid())
    returning * into v_rule;
  else
    update public.pricing_rules set name=trim(p_name),category_id=p_category_id,
       city=nullif(trim(coalesce(p_city,'')),''),base_fee_paise=p_base_fee_paise,
       per_km_paise=p_per_km_paise,per_minute_paise=p_per_minute_paise,
       minimum_fee_paise=p_minimum_fee_paise,platform_fee_bps=p_platform_fee_bps,is_active=p_active
    where id=p_id returning * into v_rule;
    if not found then raise exception 'Pricing rule not found' using errcode='P0002'; end if;
  end if;
  return v_rule;
end $$;
revoke all on function public.admin_save_pricing_rule(uuid,text,uuid,text,bigint,bigint,bigint,bigint,integer,boolean) from public,anon;
grant execute on function public.admin_save_pricing_rule(uuid,text,uuid,text,bigint,bigint,bigint,bigint,integer,boolean) to authenticated;

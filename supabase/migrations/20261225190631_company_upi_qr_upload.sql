-- Local proposal only. Instructions do not confirm payments or transfer funds.
alter table public.offline_payment_settings
  add column upi_qr_path text check (upi_qr_path is null or upi_qr_path ~ '^company/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(png|jpg|webp)$');

-- Replace the original unnamed publication constraint; retain all other checks.
do $$ declare c record; begin
  for c in select conname from pg_constraint
    where conrelid = 'public.offline_payment_settings'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) like '%is_active%'
  loop
    execute format('alter table public.offline_payment_settings drop constraint %I', c.conname);
  end loop;
end $$;
alter table public.offline_payment_settings add constraint offline_settings_published_destination
  check (not is_active or (length(trim(instructions)) > 0
    and (payment_link is not null or upi_vpa is not null or upi_qr_path is not null)));

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('company-payment-qr', 'company-payment-qr', false, 5242880,
  array['image/png','image/jpeg','image/webp']);

-- Append-only uploads: replacing/removing a QR means saving a new path/null.
-- No UPDATE/DELETE policies: a published image cannot change behind its settings version.
create policy company_payment_qr_insert on storage.objects for insert to authenticated
with check (bucket_id = 'company-payment-qr'
  and name ~ '^company/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(png|jpg|webp)$'
  and (select private.is_admin(array['finance','operations']::public.admin_role[])));
create policy company_payment_qr_select on storage.objects for select to authenticated
using (bucket_id = 'company-payment-qr' and (
  (select private.is_admin(array['finance','operations']::public.admin_role[]))
  or exists (select 1 from public.offline_payment_settings s
    where s.id = 1 and s.is_active and s.upi_qr_path = storage.objects.name)));

-- Keep the six-argument RPC for older clients: it leaves upi_qr_path unchanged.
create function public.admin_save_offline_payment_settings(
  p_is_active boolean, p_instructions text, p_payment_link text,
  p_upi_vpa text, p_upi_payee text, p_expected_version integer, p_upi_qr_path text
) returns public.offline_payment_settings language plpgsql security definer set search_path = '' as $$
declare v_settings public.offline_payment_settings;
  v_path text := nullif(trim(coalesce(p_upi_qr_path, '')), '');
begin
  if auth.uid() is null or not private.is_admin(array['finance','operations']::public.admin_role[]) then
    raise exception 'Finance or operations administrator required' using errcode = '42501';
  end if;
  if v_path is not null and not exists (
    select 1 from storage.objects where bucket_id = 'company-payment-qr' and name = v_path
      and metadata->>'mimetype' in ('image/png','image/jpeg','image/webp')
      and (metadata->>'size')::bigint between 1 and 5242880
  ) then
    raise exception 'Upload a company QR image before saving its path' using errcode = '22023';
  end if;
  update public.offline_payment_settings
  set is_active = p_is_active, instructions = trim(coalesce(p_instructions, '')),
      payment_link = nullif(trim(coalesce(p_payment_link, '')), ''),
      upi_vpa = nullif(trim(coalesce(p_upi_vpa, '')), ''),
      upi_payee = nullif(trim(coalesce(p_upi_payee, '')), ''), upi_qr_path = v_path,
      version = version + 1, updated_by = auth.uid(), updated_at = now()
  where id = 1 and version = p_expected_version returning * into v_settings;
  if not found then raise exception 'Settings changed; reload and retry' using errcode = '40001'; end if;
  return v_settings;
end $$;
revoke all on function public.admin_save_offline_payment_settings(boolean,text,text,text,text,integer,text) from public, anon;
grant execute on function public.admin_save_offline_payment_settings(boolean,text,text,text,text,integer,text) to authenticated;
comment on column public.offline_payment_settings.upi_qr_path is 'Optional company receiving UPI QR in private company-payment-qr storage. Only the published path is readable by customers.';
comment on table public.offline_payment_settings is 'Admin-managed receiving instructions. Optional uploaded company QR takes display priority over VPA-generated QR; no payment confirmation or transfer.';

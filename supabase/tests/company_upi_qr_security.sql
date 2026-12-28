-- Run after the company_upi_qr_upload migration as postgres in SQL Editor/psql.
-- Metadata-only Storage fixtures; no files are uploaded. All changes ROLLBACK.
-- Published company instructions intentionally retain existing signed-in read scope.
begin;
do $$
declare
  customer uuid := gen_random_uuid(); outsider uuid := gen_random_uuid();
  operator_id uuid := gen_random_uuid(); finance_id uuid := gen_random_uuid();
  super_id uuid := gen_random_uuid(); support_id uuid := gen_random_uuid(); actor uuid;
  path_a text := 'company/' || gen_random_uuid() || '.png';
  path_b text := 'company/' || gen_random_uuid() || '.jpg';
  path_c text := 'company/' || gen_random_uuid() || '.webp';
  s public.offline_payment_settings; affected integer;
  before_payments bigint; before_tasks bigint; before_ledger bigint;
begin
  select count(*) into before_payments from public.payments;
  select count(*) into before_tasks from public.tasks;
  select count(*) into before_ledger from public.wallet_ledger;
  insert into auth.users(id,email,raw_user_meta_data)
    select id, gen_random_uuid()::text || '@example.invalid', jsonb_build_object('full_name',name)
    from (values (customer,'QR customer'),(outsider,'QR outsider'),
      (operator_id,'QR operator'),(finance_id,'QR finance'),
      (super_id,'QR superadmin'),(support_id,'QR support')) as fixtures(id,name);
  update public.profiles set status='active' where id in (customer,outsider,operator_id,finance_id,super_id,support_id);
  insert into public.admin_memberships(user_id,role) values
    (operator_id,'operations'),(finance_id,'finance'),(super_id,'super_admin'),(support_id,'support');
  assert not (select public from storage.buckets where id='company-payment-qr'), 'QR bucket must remain private';
  assert not has_function_privilege('anon','public.admin_save_offline_payment_settings(boolean,text,text,text,text,integer,text)','execute');
  assert not has_table_privilege('authenticated','public.offline_payment_settings','update');
  select * into strict s from public.offline_payment_settings where id=1;
  perform set_config('request.jwt.claim.sub',operator_id::text,true);
  set local role authenticated;
  insert into storage.objects(bucket_id,name,metadata) values
    ('company-payment-qr',path_a,'{"mimetype":"image/png","size":512}'),
    ('company-payment-qr',path_b,'{"mimetype":"image/jpeg","size":512}');
  s := public.admin_save_offline_payment_settings(false,'Company QR only',null,null,null,s.version,path_a);
  assert s.upi_qr_path=path_a and not s.is_active;
  foreach actor in array array[customer,outsider,support_id] loop
    perform set_config('request.jwt.claim.sub',actor::text,true);
    assert not exists(select 1 from storage.objects where bucket_id='company-payment-qr' and name in (path_a,path_b)), 'Unpublished upload leaked';
    begin
      perform public.admin_save_offline_payment_settings(true,'Forged',null,null,null,s.version,path_b);
      raise exception 'Non-configuring user changed destination';
    exception when insufficient_privilege then null; end;
    begin
      insert into storage.objects(bucket_id,name,metadata) values ('company-payment-qr',path_c,'{"mimetype":"image/webp","size":100}');
      raise exception 'Non-configuring user uploaded a destination';
    exception when insufficient_privilege then null; end;
    if actor <> support_id then
      assert not exists(select 1 from public.offline_payment_settings where id=1), 'Unpublished settings leaked';
    end if;
  end loop;
  perform set_config('request.jwt.claim.sub',operator_id::text,true);
  begin
    perform public.admin_save_offline_payment_settings(true,'',null,null,null,s.version,path_a);
    raise exception 'Empty published instructions allowed';
  exception when check_violation then null; end;
  begin
    perform public.admin_save_offline_payment_settings(true,'Pay',null,'merchant@upi',null,s.version,path_a);
    raise exception 'Incomplete UPI pair allowed';
  exception when check_violation then null; end;
  begin
    perform public.admin_save_offline_payment_settings(true,'Pay',null,null,null,s.version,path_c);
    raise exception 'Missing upload accepted';
  exception when invalid_parameter_value then null; end;
  s := public.admin_save_offline_payment_settings(true,'Company QR only',null,null,null,s.version,path_a);
  assert s.is_active and s.upi_qr_path=path_a and s.payment_link is null and s.upi_vpa is null;
  begin
    perform public.admin_save_offline_payment_settings(true,'Stale',null,null,null,s.version-1,path_b);
    raise exception 'Stale version accepted';
  exception when serialization_failure then null; end;
  begin
    perform public.admin_save_offline_payment_settings(true,'No destination',null,null,null,s.version,null);
    raise exception 'Published without a destination';
  exception when check_violation then null; end;
  -- The old RPC still preserves the uploaded QR rather than clearing it.
  s := public.admin_save_offline_payment_settings(true,'Legacy save',null,null,null,s.version);
  assert s.upi_qr_path=path_a;
  foreach actor in array array[customer,outsider] loop
    perform set_config('request.jwt.claim.sub',actor::text,true);
    assert exists(select 1 from public.offline_payment_settings where id=1 and is_active);
    assert exists(select 1 from storage.objects where bucket_id='company-payment-qr' and name=path_a);
    assert not exists(select 1 from storage.objects where bucket_id='company-payment-qr' and name=path_b), 'Draft image leaked';
    update storage.objects set name=path_c where bucket_id='company-payment-qr' and name=path_a;
    get diagnostics affected=row_count;
    assert affected=0, 'Customer mutated published image';
    begin
      delete from storage.objects where bucket_id='company-payment-qr' and name=path_a;
      get diagnostics affected=row_count;
      assert affected=0, 'Customer deleted published image';
    exception when insufficient_privilege then null; end;
  end loop;
  -- Both existing configuring roles (including super_admin) retain write access.
  foreach actor in array array[finance_id,super_id] loop
    perform set_config('request.jwt.claim.sub',actor::text,true);
    s := public.admin_save_offline_payment_settings(true,'Replacement',null,null,null,s.version,path_b);
  end loop;
  perform set_config('request.jwt.claim.sub',customer::text,true);
  assert not exists(select 1 from storage.objects where bucket_id='company-payment-qr' and name=path_a), 'Replaced QR remains readable';
  assert exists(select 1 from storage.objects where bucket_id='company-payment-qr' and name=path_b);
  perform set_config('request.jwt.claim.sub',operator_id::text,true);
  update storage.objects set metadata='{}' where bucket_id='company-payment-qr' and name=path_b;
  get diagnostics affected=row_count;
  assert affected=0, 'Admin overwrote immutable published QR';
  s := public.admin_save_offline_payment_settings(false,'Unpublished',null,null,null,s.version,path_b);
  perform set_config('request.jwt.claim.sub',outsider::text,true);
  assert not exists(select 1 from storage.objects where bucket_id='company-payment-qr' and name in (path_a,path_b));
  -- Removal is explicit and version checked; re-enable VPA-generated QR fallback.
  perform set_config('request.jwt.claim.sub',operator_id::text,true);
  s := public.admin_save_offline_payment_settings(true,'Use company UPI',null,'company@upi','Company',s.version,null);
  assert s.upi_qr_path is null and s.upi_vpa='company@upi';
  reset role;
  perform set_config('request.jwt.claim.sub','',true);
  set local role anon;
  begin
    perform 1 from storage.objects where bucket_id='company-payment-qr';
    assert not found, 'Anonymous QR read allowed';
  exception when insufficient_privilege then null; end;
  begin
    perform 1 from public.offline_payment_settings;
    raise exception 'Anonymous settings read allowed';
  exception when insufficient_privilege then null; end;
  reset role;
  assert (select count(*) from public.payments)=before_payments, 'Payment ledger changed';
  assert (select count(*) from public.tasks)=before_tasks, 'Task state changed';
  assert (select count(*) from public.wallet_ledger)=before_ledger, 'Wallet ledger changed';
end $$;
select 'PASS: company UPI QR authorization, publication and version guards; all fixtures rolled back' as result;
rollback;

-- Disposable local PostgreSQL/Supabase database only, after
-- 20261225194856_approval_manual_upi.sql. Run as postgres with ON_ERROR_STOP=1.
-- Storage fixtures are metadata only; no uploads, external calls or persistent data.
begin;
set local statement_timeout='30s';
set local lock_timeout='5s';
set local plpgsql.check_asserts=on;
do $$
declare
  customer uuid:=gen_random_uuid(); operator_id uuid:=gen_random_uuid();
  finance_id uuid:=gen_random_uuid(); hero uuid:=gen_random_uuid();
  t public.tasks; cash_task public.tasks; settings public.offline_payment_settings;
  charge public.payments; receipt public.offline_payment_claims;
  entry_id bigint; task_version integer; actor uuid; n bigint;
  reference text:='QA-'||gen_random_uuid()::text;
  proof_path text; qr_path text:='company/'||gen_random_uuid()::text||'.png';
begin
  insert into auth.users(id,email,raw_user_meta_data)
  select id,gen_random_uuid()::text||'@example.invalid',
    jsonb_build_object('full_name',name,'role',role_name)
  from (values (customer,'UPI smoke customer','customer'),
    (operator_id,'UPI smoke operations','customer'),
    (finance_id,'UPI smoke finance','customer'),(hero,'UPI smoke hero','hero')) f(id,name,role_name);
  update public.profiles set status='active' where id in(customer,operator_id,finance_id,hero);
  insert into public.admin_memberships(user_id,role) values(operator_id,'operations'),(finance_id,'finance');
  update public.hero_profiles set is_online=true where user_id=hero;

  perform set_config('request.jwt.claim.sub',customer::text,true);
  set local role authenticated;
  insert into public.tasks(customer_id,category_id,title,description,pricing_status,payment_method,
    approval_required,approval_status)
  select customer,id,'Manual UPI smoke','Synthetic manual UPI approval smoke test','collecting','online',false,'approved'
  from public.categories limit 1 returning * into strict t;
  assert t.payment_method='online', 'Explicit UPI choice was overwritten';
  assert t.status='draft' and t.approval_required and t.approval_status='pending'
    and t.approved_by is null and t.approved_at is null, 'Insert bypassed approval';
  insert into public.task_stops(task_id,sequence_no,kind,address_snapshot,latitude,longitude)
  values(t.id,1,'service','{}',11.01,76.96);
  t:=public.submit_manual_pricing(t.id);
  assert t.pricing_status='pending' and t.status='draft' and t.approval_requested_at is not null;
  begin
    perform public.admin_approve_task(t.id,t.version);
    raise exception 'Customer self-approved';
  exception when insufficient_privilege then null; end;
  begin
    update public.tasks set approval_status='approved',approved_by=customer,approved_at=now() where id=t.id;
    raise exception 'Customer directly approved task';
  exception when insufficient_privilege then null; end;

  perform set_config('request.jwt.claim.sub',operator_id::text,true);
  begin
    perform public.admin_approve_task(t.id,t.version);
    raise exception 'Unpriced online task approved';
  exception when invalid_parameter_value then null; end;
  t:=public.admin_price_task(t.id,t.version,5100,'Synthetic price offer');
  select max(id) into entry_id from public.task_pricing_entries where task_id=t.id;
  begin
    perform public.admin_approve_task(t.id,t.version);
    raise exception 'Unaccepted online offer approved';
  exception when invalid_parameter_value then null; end;
  perform set_config('request.jwt.claim.sub',customer::text,true);
  t:=public.respond_task_price(t.id,entry_id,'accept');
  assert t.pricing_status='accepted' and t.customer_budget_paise=5100
    and t.status='draft' and t.approval_status='pending', 'Acceptance bypassed approval';
  reset role;
  begin
    update public.tasks set payment_method='cash' where id=t.id;
    raise exception 'Submitted payment method changed';
  exception when check_violation then null; end;
  set local role authenticated;
  perform set_config('request.jwt.claim.sub',operator_id::text,true);
  t:=public.admin_approve_task(t.id,t.version);
  assert t.status='payment_pending' and t.approval_status='approved' and t.approved_by=operator_id
    and t.payment_method='online' and t.cash_reconciliation_status='not_applicable';
  task_version:=t.version;
  t:=public.admin_approve_task(t.id,t.version);
  assert t.version=task_version, 'Approval was not idempotent';

  -- Operations can configure destinations, but cannot record settled money.
  select * into strict settings from public.offline_payment_settings where id=1;
  insert into storage.objects(id,bucket_id,name,owner_id,metadata)
  values(gen_random_uuid(),'company-payment-qr',qr_path,operator_id::text,'{"mimetype":"image/png","size":512}');
  settings:=public.admin_save_offline_payment_settings(true,'Synthetic company UPI instructions',
    null,'smoke@upi','Smoke Company',settings.version,qr_path);
  assert settings.is_active and settings.upi_qr_path=qr_path and settings.updated_by=operator_id;
  assert not exists(select 1 from public.payments where task_id=t.id), 'Settings captured payment';
  assert (select status='payment_pending' from public.tasks where id=t.id), 'Settings dispatched task';

  proof_path:=t.id::text||'/'||gen_random_uuid()::text||'.png';
  foreach actor in array array[customer,operator_id] loop
    perform set_config('request.jwt.claim.sub',actor::text,true);
    begin
      perform public.admin_record_offline_payment(t.id,5100,reference,proof_path,'Synthetic settlement confirmation');
      raise exception 'Non-finance actor captured payment';
    exception when insufficient_privilege then null; end;
    begin
      insert into public.payments(task_id,payer_id,kind,provider,idempotency_key,amount_paise,
        authorized_paise,captured_paise,status)
      values(t.id,customer,'task_charge','manual_upi',gen_random_uuid()::text,5100,5100,5100,'captured');
      raise exception 'Client directly captured payment';
    exception when insufficient_privilege then null; end;
    begin
      insert into storage.objects(id,bucket_id,name,owner_id,metadata)
      values(gen_random_uuid(),'offline-payment-proofs',proof_path,actor::text,'{"mimetype":"image/png","size":512}');
      raise exception 'Non-finance actor uploaded finance receipt';
    exception when insufficient_privilege then null; end;
  end loop;
  perform set_config('request.jwt.claim.sub',hero::text,true);
  assert not exists(select 1 from public.tasks where id=t.id), 'Unpaid task visible to hero';
  assert not exists(select 1 from public.available_task_stop_coordinates() s where s.task_id=t.id);
  begin
    perform public.claim_task(t.id,11.01,76.96);
    raise exception 'Hero claimed before payment';
  exception when invalid_parameter_value then null; end;
  reset role;
  assert not exists(select 1 from public.notifications where user_id=hero and data->>'task_id'=t.id::text
    and template_key='nearby_task'), 'Unpaid task broadcast';
  begin
    update public.tasks set status='requested' where id=t.id;
    raise exception 'Unpaid direct dispatch succeeded';
  exception when check_violation then null; end;
  begin
    update public.tasks set status='assigned',assigned_hero_id=hero where id=t.id;
    raise exception 'Unpaid direct assignment succeeded';
  exception when check_violation then null; end;
  begin
    insert into public.task_assignments(task_id,hero_id,expires_at) values(t.id,hero,now()+interval '1 hour');
    raise exception 'Unpaid assignment offer succeeded';
  exception when check_violation then null; end;

  perform set_config('request.jwt.claim.sub',finance_id::text,true);
  set local role authenticated;
  begin
    perform public.admin_record_offline_payment(t.id,5100,reference,proof_path,'Synthetic settlement confirmation');
    raise exception 'Capture without receipt succeeded';
  exception when invalid_parameter_value then null; end;
  insert into storage.objects(id,bucket_id,name,owner_id,metadata)
  values(gen_random_uuid(),'offline-payment-proofs',proof_path,finance_id::text,'{"mimetype":"image/png","size":512}');
  begin
    perform public.admin_record_offline_payment(t.id,5099,reference,proof_path,'Synthetic settlement confirmation');
    raise exception 'Incorrect payment amount succeeded';
  exception when invalid_parameter_value then null; end;
  assert not exists(select 1 from public.payments where task_id=t.id);
  t:=public.admin_record_offline_payment(t.id,5100,reference,proof_path,'Synthetic settlement confirmation');
  assert t.status='requested' and t.payment_method='online' and t.customer_budget_paise=5100;
  select * into strict charge from public.payments where task_id=t.id;
  assert charge.provider='manual_upi' and charge.kind='task_charge' and charge.status='captured'
    and charge.amount_paise=5100 and charge.authorized_paise=5100 and charge.captured_paise=5100
    and charge.refunded_paise=0 and charge.payer_id=customer and charge.currency=t.currency
    and charge.provider_reference=reference and charge.captured_at is not null
    and charge.provider_payload->>'recorded_by'=finance_id::text;
  select * into strict receipt from public.offline_payment_claims where task_id=t.id;
  assert receipt.status='verified' and receipt.payment_id=charge.id and receipt.amount_paise=5100
    and receipt.proof_storage_path=proof_path and receipt.payer_reference=reference
    and receipt.submitted_by=finance_id and receipt.reviewed_by=finance_id and receipt.reviewed_at is not null;
  reset role;
  select count(*) into n from public.notifications where user_id=hero and data->>'task_id'=t.id::text
    and template_key='nearby_task';
  assert n=1, 'Paid task must broadcast exactly once';
  perform set_config('request.jwt.claim.sub',hero::text,true);
  set local role authenticated;
  assert exists(select 1 from public.tasks where id=t.id);
  assert exists(select 1 from public.available_task_stop_coordinates() s where s.task_id=t.id);
  t:=public.claim_task(t.id,11.01,76.96);
  assert t.status='assigned' and t.assigned_hero_id=hero;

  -- Omitted method retains cash default; no price or payment required for approval.
  perform set_config('request.jwt.claim.sub',customer::text,true);
  insert into public.tasks(customer_id,category_id,title,description)
  select customer,id,'Cash smoke','Synthetic cash approval regression' from public.categories limit 1
  returning * into strict cash_task;
  assert cash_task.payment_method='cash' and cash_task.approval_status='pending';
  insert into public.task_stops(task_id,sequence_no,kind,address_snapshot,latitude,longitude)
  values(cash_task.id,1,'service','{}',11.01,76.96);
  cash_task:=public.submit_cash_task(cash_task.id);
  assert cash_task.status='draft' and cash_task.approval_requested_at is not null;
  perform set_config('request.jwt.claim.sub',operator_id::text,true);
  cash_task:=public.admin_approve_task(cash_task.id,cash_task.version);
  assert cash_task.status='requested' and cash_task.approval_status='approved'
    and cash_task.customer_budget_paise is null and cash_task.cash_reconciliation_status='expected';
  perform set_config('request.jwt.claim.sub',hero::text,true);
  cash_task:=public.claim_task(cash_task.id,11.01,76.96);
  assert cash_task.status='assigned' and cash_task.assigned_hero_id=hero;
  reset role;
  assert not exists(select 1 from public.payments where task_id=cash_task.id), 'Cash task captured online payment';
end $$;
rollback;
select 'PASS: approval/manual UPI, receipt capture, role boundaries, unpaid dispatch guards and cash regression; all fixtures rolled back' as result;

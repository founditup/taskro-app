-- Run after migrations against a disposable local database. No fixtures persist.
begin;
do $$
declare
  customer uuid := gen_random_uuid(); admin_id uuid := gen_random_uuid(); hero uuid := gen_random_uuid();
  t public.tasks; e bigint; old_entry bigint; method public.payment_method_kind;
begin
  insert into auth.users(id,raw_user_meta_data) values
    (customer,'{"full_name":"Pricing customer"}'),(admin_id,'{"full_name":"Pricing operator"}'),
    (hero,'{"full_name":"Pricing hero","role":"hero"}');
  insert into public.admin_memberships(user_id,role) values(admin_id,'operations');
  update public.hero_profiles set is_online=true where user_id=hero;
  assert not has_function_privilege('anon','public.admin_price_task(uuid,integer,bigint,text)','execute');
  assert not has_table_privilege('authenticated','public.task_pricing_entries','insert');
  foreach method in array array['cash','online']::public.payment_method_kind[] loop
    perform set_config('request.jwt.claim.sub',customer::text,true);
    set local role authenticated;
    begin
      insert into public.tasks(customer_id,category_id,title,description,pricing_status)
      select customer,id,'Invalid price','Forged acceptance','accepted' from public.categories limit 1;
      raise exception 'Forged acceptance allowed';
    exception when insufficient_privilege then null; end;
    insert into public.tasks(customer_id,category_id,title,description,payment_method,pricing_status)
    select customer,id,'Pricing smoke','Manual pricing smoke test',method,'collecting' from public.categories limit 1
    returning * into strict t;
    insert into public.task_stops(task_id,sequence_no,kind,address_snapshot,latitude,longitude)
    values(t.id,1,'pickup','{}',12,77);
    t := public.submit_manual_pricing(t.id);
    assert t.pricing_status='pending';
    begin
      insert into public.task_stops(task_id,sequence_no,kind,address_snapshot,latitude,longitude)
      values(t.id,2,'dropoff','{}',12,77);
      raise exception 'Submitted scope changed during review';
    exception when check_violation then null; end;
    begin
      perform public.admin_price_task(t.id,t.version,5100,null);
      raise exception 'Customer priced own task';
    exception when insufficient_privilege then null; end;
    perform set_config('request.jwt.claim.sub',admin_id::text,true);
    t := public.admin_price_task(t.id,t.version,null,'How many items?');
    select max(id) into e from public.task_pricing_entries where task_id=t.id;
    perform set_config('request.jwt.claim.sub',hero::text,true);
    assert not exists(select 1 from public.task_pricing_entries where task_id=t.id);
    assert not exists(select 1 from public.tasks where id=t.id);
    begin
      perform public.claim_task(t.id,12,77);
      raise exception 'Premature claim';
    exception when invalid_parameter_value then null; end;
    begin
      perform public.respond_task_price(t.id,e,'answer','Two');
      raise exception 'Unrelated account answered';
    exception when insufficient_privilege then null; end;
    reset role;
    begin
      insert into public.task_assignments(task_id,hero_id,expires_at) values(t.id,hero,now()+interval '1 hour');
      raise exception 'Premature assignment offer';
    exception when check_violation then null; end;
    perform set_config('request.jwt.claim.sub',customer::text,true);
    t := public.respond_task_price(t.id,e,'answer','Two');
    perform set_config('request.jwt.claim.sub',admin_id::text,true);
    begin
      perform public.admin_price_task(t.id,t.version-1,5100,null);
      raise exception 'Stale version applied';
    exception when serialization_failure then null; end;
    t := public.admin_price_task(t.id,t.version,5100,null);
    select max(id) into old_entry from public.task_pricing_entries where task_id=t.id;
    perform set_config('request.jwt.claim.sub',customer::text,true);
    t := public.respond_task_price(t.id,old_entry,'question','Is pickup included?');
    perform set_config('request.jwt.claim.sub',admin_id::text,true);
    t := public.admin_price_task(t.id,t.version,5100,'Pickup included');
    select max(id) into e from public.task_pricing_entries where task_id=t.id;
    perform set_config('request.jwt.claim.sub',customer::text,true);
    begin
      perform public.respond_task_price(t.id,old_entry,'accept');
      raise exception 'Obsolete offer accepted';
    exception when invalid_parameter_value then null; end;
    t := public.respond_task_price(t.id,e,'reject');
    assert t.pricing_status='rejected' and t.status='draft';
    perform set_config('request.jwt.claim.sub',admin_id::text,true);
    t := public.admin_price_task(t.id,t.version,5000,null);
    select max(id) into e from public.task_pricing_entries where task_id=t.id;
    perform set_config('request.jwt.claim.sub',customer::text,true);
    update public.tasks set expires_at=now()-interval '1 second' where id=t.id;
    begin
      perform public.respond_task_price(t.id,e,'accept');
      raise exception 'Expired offer accepted';
    exception when invalid_parameter_value then null; end;
    update public.tasks set expires_at=null where id=t.id;
    t := public.respond_task_price(t.id,e,'accept');
    assert t.customer_budget_paise=5000 and t.pricing_status='accepted';
    if method='online' then
      assert t.status='payment_pending';
      begin
        update public.tasks set status='requested' where id=t.id;
        raise exception 'Unpaid task dispatched';
      exception when check_violation then null; end;
      begin
        insert into public.payments(task_id,payer_id,kind,provider,idempotency_key,amount_paise)
        values(t.id,customer,'task_charge','test',t.id::text,4999);
        raise exception 'Wrong price charged';
      exception when check_violation then null; end;
      insert into public.payments(task_id,payer_id,kind,provider,idempotency_key,amount_paise,authorized_paise,captured_paise,status)
      values(t.id,customer,'task_charge','test',t.id::text,5000,5000,5000,'captured');
      update public.tasks set status='requested' where id=t.id;
    else
      assert t.status='requested' and t.cash_reconciliation_status='expected';
    end if;
    begin
      update public.tasks set customer_budget_paise=9000 where id=t.id;
      raise exception 'Accepted price changed';
    exception when check_violation then null; end;
    insert into public.task_assignments(task_id,hero_id,expires_at) values(t.id,hero,now()+interval '1 hour');
    perform set_config('request.jwt.claim.sub',hero::text,true);
    t := public.claim_task(t.id,12,77);
    assert t.status='assigned' and t.assigned_hero_id=hero and t.customer_budget_paise=5000;
  end loop;
  perform set_config('request.jwt.claim.sub',customer::text,true);
  insert into public.tasks(customer_id,category_id,title,description,payment_method,customer_budget_paise)
  select customer,id,'Legacy cash','Legacy booking smoke','cash',5200 from public.categories limit 1 returning * into t;
  insert into public.task_stops(task_id,sequence_no,kind,address_snapshot,latitude,longitude)
  values(t.id,1,'pickup','{}',12,77);
  t := public.submit_cash_task(t.id);
  assert t.status='requested' and t.pricing_status='legacy';
end $$;
rollback;

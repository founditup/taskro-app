-- Disposable PostgreSQL/Supabase database only. All fixtures roll back.
begin;
do $$
declare c uuid:=gen_random_uuid(); a uuid:=gen_random_uuid(); h uuid:=gen_random_uuid(); h2 uuid:=gen_random_uuid();
 t public.tasks; ver integer; n bigint;
begin
 insert into auth.users(id,raw_user_meta_data) values
 (c,'{"full_name":"Approval QA customer"}'),(a,'{"full_name":"Approval QA operator"}'),
 (h,'{"full_name":"Approval QA hero","role":"hero"}'),(h2,'{"full_name":"Approval QA offline hero","role":"hero"}');
 update auth.users set email=id::text||'@example.invalid' where id in(c,a,h,h2);
 insert into public.admin_memberships(user_id,role) values(a,'operations');
 update public.hero_profiles set is_online=true where user_id=h;
 perform set_config('request.jwt.claim.sub',c::text,true);
 set local role authenticated;
 insert into public.tasks(customer_id,category_id,title,description,pricing_status,payment_method,approval_required,approval_status)
 select c,id,'Approval QA task','Approval QA task description','collecting','online',false,'approved'
 from public.categories limit 1 returning * into strict t;
 assert t.approval_required and t.approval_status='pending' and t.payment_method='cash';
 insert into public.task_stops(task_id,sequence_no,kind,address_snapshot,latitude,longitude)
 values(t.id,1,'service','{}',11.01,76.96);
 t:=public.submit_manual_pricing(t.id);
 assert t.status='draft' and t.approval_requested_at is not null;
 begin
 perform public.admin_approve_task(t.id,t.version);
 raise exception 'Customer self approval succeeded';
 exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claim.sub',h::text,true);
 assert not exists(select 1 from public.tasks where id=t.id);
 assert not exists(select 1 from public.available_task_stop_coordinates() s where s.task_id=t.id);
 begin
 perform public.claim_task(t.id,11.01,76.96);
 raise exception 'Premature claim succeeded';
 exception when invalid_parameter_value then null; end;
 perform set_config('request.jwt.claim.sub',a::text,true);
 t:=public.admin_approve_task(t.id,t.version);
 assert t.status='requested' and t.approval_status='approved' and t.customer_budget_paise is null;
 reset role;
 assert (select count(*)=2 from public.task_email_outbox where task_id=t.id and template='hero_available');
 assert (select count(*)=1 from public.task_email_outbox where task_id=t.id and template='customer_submitted');
 assert (select count(*)>=2 from public.task_email_outbox where task_id=t.id and template='admin_submitted');
 set local role authenticated;
 ver:=t.version;
 t:=public.admin_approve_task(t.id,t.version);
 assert t.version=ver;
 reset role;
 select count(*) into n from public.notifications where data->>'task_id'=t.id::text and user_id in(h,h2);
 assert n=2, 'Both online and offline heroes must be notified once';
 perform set_config('request.jwt.claim.sub',h2::text,true);
 set local role authenticated;
 assert exists(select 1 from public.tasks where id=t.id);
 assert exists(select 1 from public.available_task_stop_coordinates() s where s.task_id=t.id);
 perform set_config('request.jwt.claim.sub',h::text,true);
 t:=public.claim_task(t.id,0,0);
 assert t.status='assigned' and t.assigned_hero_id=h;
 begin
 perform public.claim_task(t.id,0,0);
 raise exception 'Duplicate claim succeeded';
 exception when invalid_parameter_value then null; end;
 reset role;
 assert (select count(*)=1 from public.task_email_outbox where task_id=t.id and template='customer_assigned');
 perform public.claim_task_emails(10);
 assert not exists(select 1 from public.task_email_outbox where task_id=t.id and template='hero_available' and status <> 'suppressed');
 assert not has_table_privilege('authenticated','public.task_email_outbox','SELECT');
 assert not has_function_privilege('authenticated','public.claim_task_emails(integer)','EXECUTE');
 assert not exists(select 1 from public.payments where task_id=t.id);
 raise notice 'Approval, spoof prevention, private pending, offline visibility, dedupe, distant claim, null budget and payment-free assignment passed';
end $$;
rollback;

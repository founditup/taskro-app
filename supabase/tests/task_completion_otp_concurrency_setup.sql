-- LOCAL DISPOSABLE DATABASE ONLY. Supplemental multi-session fixture.
-- These committed fixtures are discarded by dropping the dedicated test database.
-- Use task_completion_otp_smoke.sql for a completely rolled-back single-session test.
begin;
insert into auth.users(id,raw_user_meta_data,email) values
 ('2b0d0000-0000-4000-8000-000000000001','{"full_name":"OTP concurrency customer"}','otp-customer@example.invalid'),
 ('2b0d0000-0000-4000-8000-000000000002','{"full_name":"OTP concurrency hero","role":"hero"}','otp-hero@example.invalid'),
 ('2b0d0000-0000-4000-8000-000000000003','{"full_name":"OTP concurrency admin"}','otp-admin@example.invalid');
update public.profiles set status='active' where id in('2b0d0000-0000-4000-8000-000000000001','2b0d0000-0000-4000-8000-000000000002','2b0d0000-0000-4000-8000-000000000003');
insert into public.admin_memberships(user_id,role) values('2b0d0000-0000-4000-8000-000000000003','operations');
insert into public.categories(id,slug,name) values('2b0d0000-0000-4000-8000-000000000004','completion-otp-concurrency-fixture','{"en":"OTP concurrency fixture"}');
insert into public.tasks(id,customer_id,category_id,title,description) values
 ('2b0d0000-0000-4000-8000-000000000005','2b0d0000-0000-4000-8000-000000000001','2b0d0000-0000-4000-8000-000000000004','OTP concurrency task','Local test database only');
select set_config('request.jwt.claim.sub','2b0d0000-0000-4000-8000-000000000003',true);
update public.tasks set status='in_progress',assigned_hero_id='2b0d0000-0000-4000-8000-000000000002',approval_status='approved',approved_by='2b0d0000-0000-4000-8000-000000000003',approved_at=now()
 where id='2b0d0000-0000-4000-8000-000000000005';
insert into public.task_proofs(task_id,submitted_by,kind,storage_path,captured_at) values
 ('2b0d0000-0000-4000-8000-000000000005','2b0d0000-0000-4000-8000-000000000002','completion','local-fixture/photo.jpg',now());
select set_config('request.jwt.claim.sub','2b0d0000-0000-4000-8000-000000000002',true);
do $$ declare t public.tasks; begin
 select * into t from public.tasks where id='2b0d0000-0000-4000-8000-000000000005';
 perform public.transition_task_status(t.id,'proof_submitted',t.version);
end $$;
select set_config('request.jwt.claim.sub','2b0d0000-0000-4000-8000-000000000001',true);
do $$ begin perform public.request_task_completion_code('2b0d0000-0000-4000-8000-000000000005'); end $$;
-- Deliberately deterministic code ONLY for this isolated test fixture.
update private.task_completion_codes set code_hash=extensions.crypt('246810',extensions.gen_salt('bf',10))
 where task_id='2b0d0000-0000-4000-8000-000000000005';
commit;

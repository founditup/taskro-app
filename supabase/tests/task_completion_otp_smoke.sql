-- Disposable database only. Every fixture and mutation is rolled back.
-- Run AFTER all migrations with psql -v ON_ERROR_STOP=1.
begin;
do $$
declare customer uuid:=gen_random_uuid(); hero uuid:=gen_random_uuid(); outsider uuid:=gen_random_uuid(); admin_id uuid:=gen_random_uuid();
 t public.tasks; category_id uuid; item_id uuid; reply jsonb; code text; old_code text; wrong text; expected integer; i integer;
begin
 insert into auth.users(id,raw_user_meta_data,email) values
 (customer,'{"full_name":"Completion OTP QA customer"}',customer::text||'@example.invalid'),
 (hero,'{"full_name":"Completion OTP QA hero","role":"hero"}',hero::text||'@example.invalid'),
 (outsider,'{"full_name":"Completion OTP QA stranger","role":"hero"}',outsider::text||'@example.invalid'),
 (admin_id,'{"full_name":"Completion OTP QA admin"}',admin_id::text||'@example.invalid');
 update public.profiles set status='active' where id in(customer,hero,outsider,admin_id);
 insert into public.admin_memberships(user_id,role) values(admin_id,'operations');
 insert into public.categories(slug,name,required_proofs) values('otp-qa-'||customer,'{"en":"Completion OTP QA"}'::jsonb,array['completion','receipt']::public.proof_kind[]) returning id into category_id;
 perform set_config('request.jwt.claim.sub',customer::text,true);
 set local role authenticated;
 insert into public.tasks(customer_id,category_id,title,description) values(customer,category_id,'Completion OTP QA task','Rollback-only completion OTP fixture') returning * into t;
 insert into public.task_checklist_items(task_id,sequence_no,title) values(t.id,1,'Required completion QA item') returning id into item_id;
 reply:=public.task_completion_code_status(t.id);
 assert reply=jsonb_build_object('status','not_issued','expires_at',null,'attempts_remaining',null);
 begin
  perform public.request_task_completion_code(t.id);
  raise exception 'Draft task obtained completion OTP';
 exception when invalid_parameter_value then null; end;
 reset role;
 perform set_config('request.jwt.claim.sub',admin_id::text,true);
 update public.tasks set approval_status='approved',approved_at=now(),approved_by=admin_id,assigned_hero_id=hero,status='in_progress',version=version+1 where id=t.id returning * into t;
 perform set_config('request.jwt.claim.sub',hero::text,true);
 set local role authenticated;
 begin
  perform public.transition_task_status(t.id,'proof_submitted',t.version);
  raise exception 'Proof requirement bypassed';
 exception when invalid_parameter_value then null; end;
 insert into public.task_proofs(task_id,submitted_by,kind,storage_path,captured_at) values(t.id,hero,'completion',hero::text||'/'||t.id::text||'/photo.jpg',now());
 begin
  perform public.transition_task_status(t.id,'proof_submitted',t.version);
  raise exception 'Checklist requirement bypassed';
 exception when invalid_parameter_value then null; end;
 perform public.complete_task_checklist_item(item_id);
 begin
  perform public.transition_task_status(t.id,'proof_submitted',t.version);
  raise exception 'Required receipt proof bypassed';
 exception when invalid_parameter_value then null; end;
 insert into public.task_proofs(task_id,submitted_by,kind,storage_path,captured_at) values(t.id,hero,'receipt',hero::text||'/'||t.id::text||'/receipt.jpg',now());
 t:=public.transition_task_status(t.id,'proof_submitted',t.version);
 assert t.status='awaiting_confirmation';
 reply:=public.complete_task_with_code(t.id,'123456',t.version);
 assert reply->>'error'='code_required';
 begin
  perform public.request_task_completion_code(t.id);
  raise exception 'Hero obtained customer OTP';
 exception when insufficient_privilege then null; end;
 reply:=public.task_completion_code_status(t.id);
 assert reply->>'status'='not_issued';
 perform set_config('request.jwt.claim.sub',outsider::text,true);
 begin
  perform public.task_completion_code_status(t.id);
  raise exception 'Stranger obtained private OTP status';
 exception when insufficient_privilege then null; end;
 begin
  perform public.task_completion_code_status(gen_random_uuid());
  raise exception 'Nonexistent task returned OTP status';
 exception when insufficient_privilege then null; end;
 begin
  perform public.request_task_completion_code(t.id);
  raise exception 'Stranger obtained customer OTP';
 exception when insufficient_privilege then null; end;
 begin
  perform public.complete_task_with_code(t.id,'123456',t.version);
  raise exception 'Stranger submitted customer OTP';
 exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claim.sub',admin_id::text,true);
 begin
  perform public.task_completion_code_status(t.id);
  raise exception 'Nonparticipant admin obtained OTP status';
 exception when insufficient_privilege then null; end;
 begin
  perform public.request_task_completion_code(t.id);
  raise exception 'Admin obtained customer OTP';
 exception when insufficient_privilege then null; end;
 begin
  perform public.transition_task_status(t.id,'completed',t.version);
  raise exception 'Admin legacy completion bypassed OTP';
 exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claim.sub',customer::text,true);
 reply:=public.request_task_completion_code(t.id);
 assert (reply->>'ok')::boolean and reply->>'code'~'^[0-9]{6}$';
 code:=reply->>'code';
 reply:=public.task_completion_code_status(t.id);
 assert reply->>'status'='active' and reply->>'attempts_remaining'='5';
 assert (select count(*)=3 from jsonb_object_keys(reply));
 assert not reply ? 'code' and not reply ? 'code_hash';
 perform set_config('request.jwt.claim.sub',hero::text,true);
 assert public.task_completion_code_status(t.id)=reply;
 perform set_config('request.jwt.claim.sub',customer::text,true);
 reply:=public.task_completion_code_status(t.id);
 assert (reply->>'expires_at')::timestamptz between clock_timestamp()+interval '9 minutes' and clock_timestamp()+interval '11 minutes';
 reply:=public.request_task_completion_code(t.id);
 assert reply->>'error'='rate_limited' and not reply ? 'code';
 begin
  perform public.transition_task_status(t.id,'completed',t.version,jsonb_build_object('otp',code));
  raise exception 'Customer legacy completion bypassed OTP';
 exception when insufficient_privilege then null; end;
 begin
  perform public.complete_task_with_code(t.id,code,t.version);
  raise exception 'Customer completed task instead of assigned hero';
 exception when insufficient_privilege then null; end;
 reset role;
 assert (select code_hash<>code and extensions.crypt(code,code_hash)=code_hash from private.task_completion_codes where task_id=t.id);
 assert not has_table_privilege('authenticated','private.task_completion_codes','SELECT');
 assert not has_table_privilege('anon','private.task_completion_codes','SELECT');
 assert not has_function_privilege('anon','public.request_task_completion_code(uuid)','EXECUTE');
 assert not has_function_privilege('anon','public.task_completion_code_status(uuid)','EXECUTE');
 assert not has_function_privilege('service_role','public.task_completion_code_status(uuid)','EXECUTE');
 assert (select provolatile='s' from pg_proc where oid='public.task_completion_code_status(uuid)'::regprocedure);
 -- Blocked customers and suspended assigned heroes cannot read private status.
 update public.profiles set status='blocked' where id=customer;
 set local role authenticated;
 begin
  perform public.task_completion_code_status(t.id);
  raise exception 'Blocked customer obtained OTP status';
 exception when insufficient_privilege then null; end;
 reset role;
 update public.profiles set status='active' where id=customer;
 update public.profiles set status='suspended' where id=hero;
 perform set_config('request.jwt.claim.sub',hero::text,true);
 set local role authenticated;
 begin
  perform public.task_completion_code_status(t.id);
  raise exception 'Suspended hero obtained OTP status';
 exception when insufficient_privilege then null; end;
 begin
  perform count(*) from private.task_completion_codes;
  raise exception 'Hero read private OTP hashes';
 exception when insufficient_privilege then null; end;
 reset role;
 update public.profiles set status='active' where id=hero;
 perform set_config('request.jwt.claim.sub',customer::text,true);
 assert not has_function_privilege('anon','public.complete_task_with_code(uuid,text,integer)','EXECUTE');
 assert not has_function_privilege('authenticated','private.assert_task_completion_evidence(uuid,uuid,uuid)','EXECUTE');
 assert not exists(select 1 from pg_publication_tables where schemaname='private' and tablename='task_completion_codes');
 begin
  update public.tasks set status='completed' where id=t.id;
  raise exception 'Direct database completion bypassed OTP';
 exception when insufficient_privilege then null; end;
 -- Missing checklist or category proof is checked AGAIN at redemption.
 update public.task_checklist_items set completed_at=null where id=item_id;
 perform set_config('request.jwt.claim.sub',hero::text,true);
 set local role authenticated;
 begin
  perform public.complete_task_with_code(t.id,code,t.version);
  raise exception 'Redemption skipped checklist';
 exception when invalid_parameter_value then null; end;
 reset role;
 update public.task_checklist_items set completed_at=now() where id=item_id;
 delete from public.task_proofs where task_id=t.id and kind='receipt';
 set local role authenticated;
 begin
  perform public.complete_task_with_code(t.id,code,t.version);
  raise exception 'Redemption skipped required proof';
 exception when invalid_parameter_value then null; end;
 insert into public.task_proofs(task_id,submitted_by,kind,storage_path,captured_at) values(t.id,hero,'receipt',hero::text||'/'||t.id::text||'/receipt.jpg',now());
 begin
  perform public.complete_task_with_code(t.id,code,t.version-1);
  raise exception 'Stale version succeeded';
 exception when serialization_failure then null; end;
 begin
  perform public.complete_task_with_code(t.id,code,null);
  raise exception 'NULL version succeeded';
 exception when serialization_failure then null; end;
 -- Expected failures return normally, so counters survive the RPC transaction.
 wrong:=case when code='000000' then '000001' else '000000' end;
 reply:=public.complete_task_with_code(t.id,wrong,t.version);
 assert reply->>'error'='invalid_code' and (reply->>'attempts_remaining')::integer=4;
 reset role;
 assert (select failed_attempts=1 from private.task_completion_codes where task_id=t.id);
 -- Reissue invalidates old code but preserves prior failures.
 old_code:=code;
 update private.task_completion_codes set issued_at=clock_timestamp()-interval '61 seconds' where task_id=t.id;
 perform set_config('request.jwt.claim.sub',customer::text,true);
 set local role authenticated;
 reply:=public.request_task_completion_code(t.id); code:=reply->>'code';
 assert (reply->>'ok')::boolean and code<>old_code;
 reset role;
 assert (select failed_attempts=1 and extensions.crypt(code,code_hash)=code_hash from private.task_completion_codes where task_id=t.id);
 -- Force expiry without a real ten-minute wait.
 update private.task_completion_codes set issued_at=clock_timestamp()-interval '11 minutes',expires_at=clock_timestamp()-interval '1 minute' where task_id=t.id;
 perform set_config('request.jwt.claim.sub',hero::text,true);
 set local role authenticated;
 reply:=public.complete_task_with_code(t.id,code,t.version);
 assert reply->>'error'='expired_code' and not reply ? 'code';
 reply:=public.task_completion_code_status(t.id);
 assert reply->>'status'='expired' and reply->>'attempts_remaining'='4';
 reset role;
 update private.task_completion_codes set expires_at=clock_timestamp()+interval '10 minutes' where task_id=t.id;
 set local role authenticated;
 -- Malformed and NULL submissions consume guesses too.
 reply:=public.complete_task_with_code(t.id,'x',t.version);
 assert (reply->>'attempts_remaining')::integer=3;
 reply:=public.complete_task_with_code(t.id,null,t.version);
 assert (reply->>'attempts_remaining')::integer=2;
 reply:=public.complete_task_with_code(t.id,repeat('x',1000),t.version);
 assert (reply->>'attempts_remaining')::integer=1;
 wrong:=case when code='000000' then '000001' else '000000' end;
 reply:=public.complete_task_with_code(t.id,wrong,t.version);
 assert reply->>'error'='locked' and reply->>'attempts_remaining'='0' and reply ? 'retry_at';
 reply:=public.task_completion_code_status(t.id);
 assert reply->>'status'='locked' and reply->>'attempts_remaining'='0' and not reply ? 'code';
 reply:=public.complete_task_with_code(t.id,code,t.version);
 assert reply->>'error'='locked';
 perform set_config('request.jwt.claim.sub',customer::text,true);
 reply:=public.request_task_completion_code(t.id);
 assert reply->>'error'='locked' and not reply ? 'code';
 reset role;
 assert (select failed_attempts=5 from private.task_completion_codes where task_id=t.id);
 update private.task_completion_codes set locked_until=clock_timestamp()-interval '1 minute',issued_at=clock_timestamp()-interval '61 seconds' where task_id=t.id;
 -- Even after lock expires, the old code cannot be used without customer reissue.
 perform set_config('request.jwt.claim.sub',hero::text,true);
 set local role authenticated;
 reply:=public.complete_task_with_code(t.id,code,t.version);
 assert reply->>'error'='code_required';
 assert public.task_completion_code_status(t.id)=jsonb_build_object('status','not_issued','expires_at',null,'attempts_remaining',null);
 perform set_config('request.jwt.claim.sub',customer::text,true);
 reply:=public.request_task_completion_code(t.id); code:=reply->>'code';
 assert (reply->>'ok')::boolean;
 reset role;
 assert (select failed_attempts=0 from private.task_completion_codes where task_id=t.id);
 -- Reassignment cannot reuse an existing challenge.
 update public.tasks set assigned_hero_id=outsider,version=version+1 where id=t.id returning * into t;
 assert (select code_hash is null from private.task_completion_codes where task_id=t.id);
 update private.task_completion_codes set issued_at=clock_timestamp()-interval '61 seconds' where task_id=t.id;
 set local role authenticated;
 begin
  perform public.request_task_completion_code(t.id);
  raise exception 'Reassignment accepted previous hero evidence';
 exception when invalid_parameter_value then null; end;
 perform set_config('request.jwt.claim.sub',hero::text,true);
 begin
  perform public.complete_task_with_code(t.id,code,t.version);
  raise exception 'Former hero redeemed code';
 exception when insufficient_privilege then null; end;
 reset role;
 -- Restore original hero; original evidence is intentionally needed again.
 update public.tasks set assigned_hero_id=hero,version=version+1 where id=t.id returning * into t;
 update private.task_completion_codes set issued_at=clock_timestamp()-interval '61 seconds' where task_id=t.id;
 perform set_config('request.jwt.claim.sub',customer::text,true);
 set local role authenticated;
 reply:=public.request_task_completion_code(t.id); code:=reply->>'code';
 perform set_config('request.jwt.claim.sub',hero::text,true);
 reply:=public.complete_task_with_code(t.id,code,t.version);
 assert (reply->>'ok')::boolean and reply->'task'->>'status'='completed';
 assert public.task_completion_code_status(t.id)=jsonb_build_object('status','verified','expires_at',null,'attempts_remaining',null);
 perform set_config('request.jwt.claim.sub',customer::text,true);
 assert public.task_completion_code_status(t.id)->>'status'='verified';
 perform set_config('request.jwt.claim.sub',hero::text,true);
 assert (reply->'task'->>'version')::integer=t.version+1 and reply->'task'->>'completed_at' is not null;
 assert not reply ? 'code' and not (reply->'task') ? 'code';
 begin
  perform public.complete_task_with_code(t.id,code,t.version);
  raise exception 'Completed OTP replay succeeded';
 exception when invalid_parameter_value then null; end;
 reset role;
 assert (select consumed_at is not null and code_hash is null from private.task_completion_codes where task_id=t.id);
 assert (select count(*)=1 from public.task_events where task_id=t.id and to_status='completed');
 assert not exists(select 1 from public.task_events where task_id=t.id and payload::text like '%'||code||'%');
 assert not exists(select 1 from public.notifications where data->>'task_id'=t.id::text and (data::text like '%'||code||'%' or body like '%'||code||'%'));
 perform set_config('request.jwt.claim.sub',customer::text,true);
 set local role authenticated;
 begin
  perform public.request_task_completion_code(t.id);
  raise exception 'Completed task issued another code';
 exception when invalid_parameter_value then null; end;
 reset role;
 -- Successful verification remains visible through the post-completion lifecycle.
 update public.tasks set status='payment_released',version=version+1 where id=t.id;
 set local role authenticated;
 assert public.task_completion_code_status(t.id)->>'status'='verified';
 reset role;
 update public.tasks set status='rated',version=version+1 where id=t.id;
 set local role authenticated;
 assert public.task_completion_code_status(t.id)->>'status'='verified';
 reset role;
 perform set_config('request.jwt.claim.sub','',true);
 set local role authenticated;
 begin
  perform public.request_task_completion_code(t.id);
  raise exception 'Unauthenticated customer challenge succeeded';
 exception when invalid_authorization_specification then null; end;
 begin
  perform public.task_completion_code_status(t.id);
  raise exception 'Unauthenticated status succeeded';
 exception when invalid_authorization_specification then null; end;
 begin
  perform public.complete_task_with_code(t.id,code,t.version);
  raise exception 'Unauthenticated redemption succeeded';
 exception when invalid_authorization_specification then null; end;
 reset role;
 raise notice 'Completion OTP rollback checks passed: authentication, parties, lifecycle, proof/checklist, expiry, cooldown, durable attempts, lock, rotation, reassignment, versioning, one-shot completion, legacy/direct bypass, private hash, all five read-only status states, status access restrictions and no shared-code disclosure';
end $$;
rollback;

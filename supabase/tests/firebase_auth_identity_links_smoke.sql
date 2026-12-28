-- Run only on a disposable PostgreSQL/Supabase database. Every fixture rolls back.
begin;
do $$
declare
 a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); gone uuid:=gen_random_uuid();
 uid text:='qa-firebase-'||gen_random_uuid()::text; result jsonb; linked uuid; t public.tasks; cat uuid:=gen_random_uuid();
begin
 insert into auth.users(id,email,raw_user_meta_data) values
 (a,'Firebase-QA-A@example.test','{"full_name":"Firebase identity QA A"}'),
 (b,'firebase-qa-b@example.test','{"full_name":"Firebase identity QA B"}'),
 (gone,'firebase-qa-gone@example.test','{"full_name":"Firebase identity QA deleted"}');
 update public.profiles set status='active' where id in(a,b,gone);
 update public.profiles set phone='9876543210' where id=a;
 update public.profiles set phone='+91 98765 43211' where id=b;
 update public.profiles set deleted_at=now(),phone='9876543212' where id=gone;
 assert not has_table_privilege('anon','private.firebase_auth_identities','SELECT');
 assert not has_table_privilege('authenticated','private.firebase_auth_identities','SELECT');
 assert not has_table_privilege('service_role','private.firebase_auth_identities','SELECT');
 assert not has_table_privilege('service_role','private.firebase_auth_identities','UPDATE');
 assert not has_function_privilege('anon','public.firebase_identity_lookup(text,text,text)','EXECUTE');
 assert not has_function_privilege('authenticated','public.firebase_identity_lookup(text,text,text)','EXECUTE');
 assert not has_function_privilege('anon','public.bind_firebase_identity(text,uuid)','EXECUTE');
 assert not has_function_privilege('authenticated','public.bind_firebase_identity(text,uuid)','EXECUTE');
 assert has_function_privilege('service_role','public.firebase_identity_lookup(text,text,text)','EXECUTE');
 assert has_function_privilege('service_role','public.bind_firebase_identity(text,uuid)','EXECUTE');
 assert (select relrowsecurity from pg_class where oid='private.firebase_auth_identities'::regclass);
 set local role anon;
 begin perform public.firebase_identity_lookup(uid); raise exception 'Anonymous identity lookup succeeded';
 exception when insufficient_privilege then null; end;
 set local role authenticated;
 begin perform public.bind_firebase_identity(uid,a); raise exception 'Browser identity binding succeeded';
 exception when insufficient_privilege then null; end;
 reset role;
 set local role service_role;
 result:=public.firebase_identity_lookup(uid,'  FIREBASE-QA-A@EXAMPLE.TEST  ','+91 (98765) 43210');
 assert result=jsonb_build_object('linked_user_id',null,'email_user_id',a,'phone_user_id',a);
 assert (public.firebase_identity_lookup(uid,null,'919876543211')->>'phone_user_id')::uuid=b;
 assert public.firebase_identity_lookup(uid,null,'invalid')->>'phone_user_id' is null;
 assert public.firebase_identity_lookup(uid,null,'+1 212 555 0100')->>'phone_user_id' is null;
 assert public.firebase_identity_lookup(uid,'firebase-qa-gone@example.test','9876543212')=jsonb_build_object('linked_user_id',null,'email_user_id',null,'phone_user_id',null);
 -- A phone match alone never creates a link.
 assert public.firebase_identity_lookup(uid,null,'9876543210')->>'linked_user_id' is null;
 linked:=public.bind_firebase_identity(uid,a); assert linked=a;
 assert public.bind_firebase_identity(uid,a)=a;
 assert public.bind_firebase_identity(uid||'-second-provider',a)=a;
 begin perform public.bind_firebase_identity(uid,b); raise exception 'Existing UID was rebound';
 exception when unique_violation then null; end;
 assert (public.firebase_identity_lookup(uid)->>'linked_user_id')::uuid=a;
 begin perform public.bind_firebase_identity('',a); raise exception 'Blank UID succeeded';
 exception when invalid_parameter_value then null; end;
 begin perform public.bind_firebase_identity(repeat('x',129),a); raise exception 'Oversized UID succeeded';
 exception when invalid_parameter_value then null; end;
 begin perform public.bind_firebase_identity(uid||'-deleted',gone); raise exception 'Deleted profile binding succeeded';
 exception when insufficient_privilege then null; end;
 reset role;
 update public.profiles set status='suspended' where id=b;
 set local role service_role;
 begin perform public.bind_firebase_identity(uid||'-suspended',b); raise exception 'Suspended binding succeeded';
 exception when insufficient_privilege then null; end;
 reset role;
 update public.profiles set status='active' where id=b;
 update auth.users set deleted_at=now() where id=b;
 set local role service_role;
 assert public.firebase_identity_lookup(uid,'firebase-qa-b@example.test','9876543211')->>'email_user_id' is null;
 assert public.firebase_identity_lookup(uid,null,'9876543211')->>'phone_user_id' is null;
 begin perform public.bind_firebase_identity(uid||'-deleted-auth',b); raise exception 'Deleted auth binding succeeded';
 exception when insufficient_privilege then null; end;
 reset role;
 update auth.users set deleted_at=null where id=b;
 update auth.users set email='FIREBASE-QA-A@EXAMPLE.TEST' where id=b;
 set local role service_role;
 begin perform public.firebase_identity_lookup(uid,'firebase-qa-a@example.test'); raise exception 'Ambiguous email match succeeded';
 exception when cardinality_violation then null; end;
 reset role;
 update auth.users set email='firebase-qa-b@example.test' where id=b;
 -- Legacy formatting can produce duplicate normalized phones. Reject ambiguity.
 update public.profiles set phone='+919876543210' where id=b;
 set local role service_role;
 begin perform public.firebase_identity_lookup(uid,null,'9876543210'); raise exception 'Ambiguous phone match succeeded';
 exception when cardinality_violation then null; end;
 reset role;
 assert (select count(*)=2 from private.firebase_auth_identities where user_id=a);
 -- Existing task queue semantics stay unchanged except synthetic .invalid addresses.
 insert into public.categories(id,slug,name) values(cat,'firebase-email-qa-'||cat::text,'{"en":"Firebase email QA"}');
 perform set_config('request.jwt.claim.sub',a::text,true);
 insert into public.tasks(customer_id,category_id,title,description) values(a,cat,'Firebase email QA','Disposable fixture') returning * into t;
 perform private.enqueue_task_email(t,a,'  Phone-Only@Taskro.Invalid  ','customer_submitted');
 perform private.enqueue_task_email(t,a,'phone@nested.taskro.invalid','customer_submitted');
 perform private.enqueue_task_email(t,a,'phone@example.invalid','customer_submitted');
 assert not exists(select 1 from public.task_email_outbox where task_id=t.id);
 perform private.enqueue_task_email(t,a,'  Deliverable@Example.Test  ','customer_submitted');
 perform private.enqueue_task_email(t,a,'deliverable@example.test','customer_submitted');
 assert (select count(*)=1 from public.task_email_outbox where task_id=t.id);
 assert (select recipient_email='deliverable@example.test' and template='customer_submitted'
  and event_key=t.id::text||':customer_submitted:deliverable@example.test:'
  and payload=jsonb_build_object('task_number',t.task_number,'title',t.title)
  from public.task_email_outbox where task_id=t.id);
 raise notice 'Firebase identity privacy, role grants, immutable binding, phone normalization, deletion checks, ambiguity rejection and synthetic-email suppression passed';
end $$;
rollback;

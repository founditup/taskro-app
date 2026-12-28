-- After both sessions finish, exactly one user owns the UID; same-user retries are idempotent.
begin;
do $$ declare result jsonb; begin
 assert (select count(*)=1 from private.firebase_auth_identities where firebase_uid='local-firebase-concurrent-uid');
 assert (select user_id='fb1d0000-0000-4000-8000-000000000001' from private.firebase_auth_identities where firebase_uid='local-firebase-concurrent-uid');
 set local role service_role;
 assert public.bind_firebase_identity('local-firebase-concurrent-uid','fb1d0000-0000-4000-8000-000000000001')='fb1d0000-0000-4000-8000-000000000001';
 begin
  perform public.bind_firebase_identity('local-firebase-concurrent-uid','fb1d0000-0000-4000-8000-000000000002');
  raise exception 'Second committed binding overwrote the winner';
 exception when unique_violation then null; end;
 result:=public.firebase_identity_lookup('local-firebase-concurrent-uid');
 assert result->>'linked_user_id'='fb1d0000-0000-4000-8000-000000000001';
 reset role;
 raise notice 'Concurrent Firebase UID binding: one winner, no overwrite, idempotent same-user retry';
end $$;
rollback;
-- Remove only the dedicated test fixtures created by concurrency_setup.sql.
begin;
delete from private.firebase_auth_identities where firebase_uid='local-firebase-concurrent-uid';
delete from auth.users where id in('fb1d0000-0000-4000-8000-000000000001','fb1d0000-0000-4000-8000-000000000002');
commit;

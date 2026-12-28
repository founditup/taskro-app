-- Session B: run while Session A sleeps. This attempt must serialize, not rebind.
begin;
set local role service_role;
set local lock_timeout='300ms';
do $$ begin
 begin
  perform public.bind_firebase_identity('local-firebase-concurrent-uid','fb1d0000-0000-4000-8000-000000000002');
  raise exception 'Concurrent binding did not serialize';
 exception when lock_not_available then
  raise notice 'Concurrent binding correctly waited for the unique UID lock';
 end;
end $$;
rollback;

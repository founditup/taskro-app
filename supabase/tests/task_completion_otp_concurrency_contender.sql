-- Session B: run while winner.sql is sleeping. Its fixture checks roll back.
begin;
select set_config('request.jwt.claim.sub','2b0d0000-0000-4000-8000-000000000002',true);
set local role authenticated;
set local lock_timeout='300ms';
do $$ begin
 begin
  perform public.complete_task_with_code('2b0d0000-0000-4000-8000-000000000005','246810',3);
  raise exception 'Concurrent redemption did not serialize on the task';
 exception when lock_not_available then
  raise notice 'Concurrent redemption correctly blocked on the task lock';
 end;
end $$;
rollback;

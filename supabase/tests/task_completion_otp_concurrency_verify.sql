-- After both sessions finish, no second redemption/completion is possible.
begin;
do $$ begin
 assert (select status='completed' and version=4 from public.tasks where id='2b0d0000-0000-4000-8000-000000000005');
 assert (select count(*)=1 from public.task_events where task_id='2b0d0000-0000-4000-8000-000000000005' and to_status='completed');
 assert (select consumed_at is not null and code_hash is null from private.task_completion_codes where task_id='2b0d0000-0000-4000-8000-000000000005');
 perform set_config('request.jwt.claim.sub','2b0d0000-0000-4000-8000-000000000002',true);
 set local role authenticated;
 begin
  perform public.complete_task_with_code('2b0d0000-0000-4000-8000-000000000005','246810',3);
  raise exception 'Concurrent completion replay succeeded';
 exception when invalid_parameter_value then null; end;
 reset role;
 raise notice 'Concurrent completion: exactly one committed completion, no OTP replay';
end $$;
rollback;

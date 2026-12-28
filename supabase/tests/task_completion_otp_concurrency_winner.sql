-- Session A: execute on the disposable database after concurrency_setup.sql.
begin;
select set_config('request.jwt.claim.sub','2b0d0000-0000-4000-8000-000000000002',true);
set local role authenticated;
do $$ declare r jsonb; begin
 r:=public.complete_task_with_code('2b0d0000-0000-4000-8000-000000000005','246810',3);
 assert (r->>'ok')::boolean;
end $$;
-- Keep the lock held while session B probes it.
select pg_sleep(3);
commit;

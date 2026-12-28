-- Session A: run after concurrency_setup.sql on the dedicated local database.
begin;
set local role service_role;
select public.bind_firebase_identity('local-firebase-concurrent-uid','fb1d0000-0000-4000-8000-000000000001');
-- Hold the unique-index conflict until the second session probes it.
select pg_sleep(3);
commit;

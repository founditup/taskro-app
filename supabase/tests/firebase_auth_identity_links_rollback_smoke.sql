-- DESTRUCTIVE TO THE LOCAL TEST MIGRATION ONLY: run in a disposable database.
\ir ../rollbacks/20261226020000_firebase_auth_identity_links.sql
begin;
do $$ begin
 assert to_regclass('private.firebase_auth_identities') is null;
 assert to_regprocedure('public.firebase_identity_lookup(text,text,text)') is null;
 assert to_regprocedure('public.bind_firebase_identity(text,uuid)') is null;
 assert position('.invalid' in pg_get_functiondef('private.enqueue_task_email(public.tasks,uuid,text,text,text)'::regprocedure))=0;
 assert not has_function_privilege('anon','private.enqueue_task_email(public.tasks,uuid,text,text,text)','EXECUTE');
 assert not has_function_privilege('authenticated','private.enqueue_task_email(public.tasks,uuid,text,text,text)','EXECUTE');
 raise notice 'Firebase identity rollback removed private links/RPCs and restored the prior enqueue function';
end $$;
rollback;
-- The migration can be cleanly re-applied after rollback.
\ir ../migrations/20261226020000_firebase_auth_identity_links.sql
\ir firebase_auth_identity_links_smoke.sql

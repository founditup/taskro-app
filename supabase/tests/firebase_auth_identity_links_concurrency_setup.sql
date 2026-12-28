-- DISPOSABLE LOCAL DATABASE ONLY. Committed fixtures support two independent sessions.
begin;
insert into auth.users(id,email,raw_user_meta_data) values
 ('fb1d0000-0000-4000-8000-000000000001','firebase-race-a@example.invalid','{"full_name":"Firebase binding race A"}'),
 ('fb1d0000-0000-4000-8000-000000000002','firebase-race-b@example.invalid','{"full_name":"Firebase binding race B"}');
update public.profiles set status='active' where id in('fb1d0000-0000-4000-8000-000000000001','fb1d0000-0000-4000-8000-000000000002');
commit;

begin;

do $$
declare missing_rls text;
begin
  select string_agg(c.relname, ', ') into missing_rls
  from pg_class c join pg_namespace n on n.oid=c.relnamespace
  where n.nspname='public' and c.relkind='r' and not c.relrowsecurity;
  if missing_rls is not null then raise exception 'public tables without RLS: %',missing_rls; end if;
end $$;

do $$
begin
  if has_table_privilege('anon','public.tasks','select') then raise exception 'anon can select tasks'; end if;
  if has_table_privilege('authenticated','public.payments','insert') then raise exception 'clients can insert payments'; end if;
  if has_table_privilege('authenticated','public.wallet_ledger','insert') then raise exception 'clients can mutate wallet ledger'; end if;
  if has_table_privilege('authenticated','public.tasks','update') then raise exception 'clients can bypass task state function'; end if;
  if has_column_privilege('authenticated','public.profiles','role','update') then raise exception 'users can self-promote profile role'; end if;
  if has_column_privilege('authenticated','public.hero_profiles','kyc_status','update') then raise exception 'heroes can self-approve KYC'; end if;
end $$;

select plan(1);
select ok((select count(*) >= 8 from public.categories), 'live catalog categories are installed');
select * from finish();
rollback;

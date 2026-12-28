begin;

-- Deliberately uses core Postgres only; pgTAP is not enabled on production.
do $$
declare v_table text;
begin
  foreach v_table in array array['hero_connections','direct_messages','task_media','quote_media'] loop
    if not (select relrowsecurity from pg_class where oid=('public.'||v_table)::regclass) then
      raise exception '% must use RLS',v_table;
    end if;
  end loop;
  if has_table_privilege('anon','public.hero_connections','select')
     or has_table_privilege('anon','public.direct_messages','select') then
    raise exception 'anonymous role can read private connection data';
  end if;
  if has_table_privilege('authenticated','public.direct_messages','update')
     or has_table_privilege('authenticated','public.task_media','update')
     or has_table_privilege('authenticated','public.quote_media','update') then
    raise exception 'clients can edit private messages or media ownership';
  end if;
  if (select public from storage.buckets where id='task-request-media') is distinct from false
     or (select public from storage.buckets where id='quote-proposal-audio') is distinct from false then
    raise exception 'task and proposal media buckets must be private';
  end if;
  if (select count(*) from pg_policies where schemaname='public' and tablename='direct_messages') <> 2 then
    raise exception 'direct message read/write policies are missing';
  end if;
end $$;

select 'connections and media schema checks passed' as result;

rollback;

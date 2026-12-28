-- Persist invitation/status metadata only. Voice/video and SDP stay out of Postgres.
create table public.connection_calls (
  id uuid primary key default gen_random_uuid(),
  connection_id uuid not null references public.hero_connections(id) on delete cascade,
  caller_id uuid not null references public.profiles(id),
  caller_session uuid not null,
  answer_session uuid,
  kind text not null check(kind in ('voice','video')),
  status text not null default 'ringing' check(status in ('ringing','active','declined','ended')),
  created_at timestamptz not null default now(),
  answered_at timestamptz,
  ended_at timestamptz
);
create unique index connection_calls_one_open on public.connection_calls(connection_id) where status in ('ringing','active');
create index connection_calls_ringing_time on public.connection_calls(created_at desc) where status='ringing';
create index connection_calls_caller on public.connection_calls(caller_id,created_at desc);
alter table public.connection_calls enable row level security;
revoke all on public.connection_calls from anon,authenticated;
grant select,insert,update on public.connection_calls to authenticated;
create policy connection_calls_read on public.connection_calls for select to authenticated
using(private.can_write_connection_chat(connection_id));
create policy connection_calls_insert on public.connection_calls for insert to authenticated
with check(caller_id=(select auth.uid()) and private.can_write_connection_chat(connection_id)
  and status='ringing' and answer_session is null and answered_at is null and ended_at is null);
create policy connection_calls_update on public.connection_calls for update to authenticated
using(private.can_write_connection_chat(connection_id))
with check(private.can_write_connection_chat(connection_id));

create function private.guard_connection_call() returns trigger language plpgsql set search_path='' as $$
begin
  if tg_op='INSERT' then new.created_at:=now(); return new; end if;
  if (new.id,new.connection_id,new.caller_id,new.caller_session,new.kind,new.created_at)
    is distinct from (old.id,old.connection_id,old.caller_id,old.caller_session,old.kind,old.created_at) then
    raise exception 'Call identity is immutable' using errcode='42501';
  end if;
  if old.status not in ('ringing','active') then raise exception 'This call has ended' using errcode='22023'; end if;
  if new.status='active' then
    if old.status<>'ringing' or (select auth.uid())=old.caller_id or new.answer_session is null
      or old.created_at<now()-interval '60 seconds' then
      raise exception 'Only the recipient can answer a ringing call' using errcode='42501';
    end if;
    new.answered_at:=now(); new.ended_at:=null;
  elsif new.status in ('ended','declined') then
    if new.status='declined' and (old.status<>'ringing' or (select auth.uid())=old.caller_id) then
      raise exception 'Only the recipient can decline a ringing call' using errcode='42501';
    end if;
    new.ended_at:=now(); new.answered_at:=old.answered_at; new.answer_session:=old.answer_session;
  else raise exception 'Invalid call transition' using errcode='22023'; end if;
  return new;
end $$;
revoke all on function private.guard_connection_call() from public,anon,authenticated;
create trigger connection_call_guard before insert or update on public.connection_calls for each row execute function private.guard_connection_call();

create function public.start_connection_call(p_connection_id uuid,p_kind text,p_session uuid)
returns uuid language plpgsql security invoker set search_path='' as $$
declare v_id uuid;
begin
  if not private.can_write_connection_chat(p_connection_id) or p_kind not in ('voice','video') or p_session is null then
    raise exception 'An active accepted connection is required' using errcode='42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_connection_id::text,0));
  update public.connection_calls set status='ended'
    where connection_id=p_connection_id and ((status='ringing' and created_at<now()-interval '60 seconds')
      or (status='active' and answered_at<now()-interval '2 hours'));
  if exists(select 1 from public.connection_calls where connection_id=p_connection_id and status in ('ringing','active')) then
    raise exception 'There is already a call in progress' using errcode='22023';
  end if;
  insert into public.connection_calls(connection_id,caller_id,caller_session,kind)
    values(p_connection_id,(select auth.uid()),p_session,p_kind) returning id into v_id;
  return v_id;
end $$;
revoke all on function public.start_connection_call(uuid,text,uuid) from public,anon;
grant execute on function public.start_connection_call(uuid,text,uuid) to authenticated;
alter publication supabase_realtime add table public.connection_calls;
notify pgrst,'reload schema';

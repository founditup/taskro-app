-- Capability-scoped, expiring sample scenarios. No access to production task tables.
create table public.demo_rooms (
 id uuid primary key default gen_random_uuid(),
 state jsonb not null check (jsonb_typeof(state)='object' and octet_length(state::text)<=131072),
 version integer not null default 1,
 expires_at timestamptz not null default now()+interval '24 hours'
);
alter table public.demo_rooms enable row level security;
revoke all on public.demo_rooms from public,anon,authenticated;
create function public.create_demo_room(p_state jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r public.demo_rooms;
begin
 if p_state->>'version' is distinct from '1' or jsonb_typeof(p_state->'tasks') is distinct from 'array'
   or jsonb_typeof(p_state->'messages') is distinct from 'array' then
   raise exception 'Invalid sample scenario' using errcode='22023';
 end if;
 delete from public.demo_rooms where expires_at<now();
 insert into public.demo_rooms(state) values(p_state) returning * into r;
 return jsonb_build_object('id',r.id,'state',r.state,'version',r.version);
end $$;
create function public.read_demo_room(p_room_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r public.demo_rooms;
begin
 select * into r from public.demo_rooms where id=p_room_id and expires_at>now();
 if not found then raise exception 'Demo scenario expired or unavailable' using errcode='P0002'; end if;
 return jsonb_build_object('id',r.id,'state',r.state,'version',r.version);
end $$;
create function public.update_demo_room(p_room_id uuid,p_expected_version integer,p_state jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r public.demo_rooms;
begin
 if p_state->>'version' is distinct from '1' or jsonb_typeof(p_state->'tasks') is distinct from 'array'
   or jsonb_typeof(p_state->'messages') is distinct from 'array' then
   raise exception 'Invalid sample scenario' using errcode='22023'; end if;
 update public.demo_rooms set state=p_state,version=version+1
 where id=p_room_id and version=p_expected_version and expires_at>now() returning * into r;
 if not found then raise exception 'Demo changed; refresh and retry' using errcode='40001'; end if;
 return jsonb_build_object('id',r.id,'state',r.state,'version',r.version);
end $$;
revoke all on function public.create_demo_room(jsonb),public.read_demo_room(uuid),public.update_demo_room(uuid,integer,jsonb) from public;
grant execute on function public.create_demo_room(jsonb),public.read_demo_room(uuid),public.update_demo_room(uuid,integer,jsonb) to anon,authenticated;
notify pgrst,'reload schema';

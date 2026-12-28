begin;
do $$
declare r jsonb; n jsonb; room uuid;
begin
 assert not has_table_privilege('anon','public.demo_rooms','select');
 assert not has_table_privilege('anon','public.tasks','insert');
 set local role anon;
 r:=public.create_demo_room('{"version":1,"tasks":[],"messages":[]}');
 room:=(r->>'id')::uuid;
 n:=public.read_demo_room(room);
 assert n=r;
 n:=public.update_demo_room(room,1,'{"version":1,"tasks":[{"title":"QA task"}],"messages":[]}');
 assert n->>'version'='2';
 begin
 perform public.update_demo_room(room,1,'{"version":1,"tasks":[],"messages":[]}');
 raise exception 'Lost-update guard failed';
 exception when serialization_failure then null; end;
 begin
 perform public.read_demo_room(gen_random_uuid());
 raise exception 'Unknown room readable';
 exception when no_data_found then null; end;
 reset role;
 update public.demo_rooms set expires_at=now()-interval '1 second' where id=room;
 set local role anon;
 begin
 perform public.read_demo_room(room);
 raise exception 'Expired room readable';
 exception when no_data_found then null; end;
 reset role;
 raise notice 'Anonymous room roundtrip, CAS, expired/unknown denial and production isolation passed';
end $$;
rollback;

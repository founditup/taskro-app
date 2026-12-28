-- Only accepted, active participants may exchange ephemeral WebRTC signaling.
-- Client Broadcast/Presence is not persisted in realtime.messages (the table
-- is used by Supabase for authorization). Chat and attachments use DTLS/SCTP.
create function private.can_access_connection_room(p_topic text)
returns boolean language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or p_topic !~ '^connection-room:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return false;
  end if;
  return exists (
    select 1 from public.hero_connections c
    join public.profiles customer on customer.id=c.customer_id
    join public.profiles hero on hero.id=c.hero_id
    where c.id=substring(p_topic from 17)::uuid
      and c.status='accepted' and (c.customer_id=auth.uid() or c.hero_id=auth.uid())
      and customer.status='active' and hero.status='active'
  );
end;
$$;
revoke all on function private.can_access_connection_room(text) from public, anon;
grant execute on function private.can_access_connection_room(text) to authenticated;

-- realtime.messages is managed by Supabase and already has RLS enabled.
create policy connection_room_read on realtime.messages for select to authenticated
using (extension in ('broadcast','presence') and private.can_access_connection_room((select realtime.topic())));
create policy connection_room_write on realtime.messages for insert to authenticated
with check (extension in ('broadcast','presence') and private.can_access_connection_room((select realtime.topic())));
-- Prevent a future general-purpose Realtime policy from opening these rooms.
create policy connection_room_members_only on realtime.messages as restrictive for all to authenticated
using ((select realtime.topic()) not like 'connection-room:%' or private.can_access_connection_room((select realtime.topic())))
with check ((select realtime.topic()) not like 'connection-room:%' or private.can_access_connection_room((select realtime.topic())));

-- Older clients must not continue persisting direct messages after this rollout.
-- Existing records are not deleted; this project had no direct messages at rollout.
revoke insert on public.direct_messages from authenticated;

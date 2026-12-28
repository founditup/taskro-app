create function private.validate_profile_avatar() returns trigger language plpgsql set search_path='' as $$
begin
  if new.avatar_path is distinct from old.avatar_path and new.avatar_path is not null then
    if split_part(new.avatar_path,'/',1)<>new.id::text
      or private.owned_upload_mime('avatars',new.avatar_path) not in ('image/jpeg','image/png','image/webp')
      or private.owned_upload_mime('avatars',new.avatar_path) is null then
      raise exception 'Upload a supported photo to your own profile' using errcode='42501';
    end if;
  end if;
  return new;
end $$;
revoke all on function private.validate_profile_avatar() from public,anon,authenticated;
create trigger profile_avatar_guard before update of avatar_path on public.profiles for each row execute function private.validate_profile_avatar();

-- Expose only the selected task partner's public display fields, never contact details.
create function private.task_chat_people(p_task_ids uuid[])
returns table(task_id uuid,full_name text,avatar_path text)
language sql stable security definer set search_path='' as $$
  select t.id,p.full_name,p.avatar_path from public.tasks t
  join public.conversations c on c.task_id=t.id
  join public.profiles p on p.id=case when t.customer_id=(select auth.uid()) then t.assigned_hero_id else t.customer_id end
  where t.id=any(p_task_ids) and cardinality(p_task_ids)<=100 and (select auth.uid()) in (t.customer_id,t.assigned_hero_id)
    and private.can_read_task_chat(c.id) and p.status='active';
$$;
revoke all on function private.task_chat_people(uuid[]) from public,anon;
grant execute on function private.task_chat_people(uuid[]) to authenticated;
create function public.task_chat_people(p_task_ids uuid[])
returns table(task_id uuid,full_name text,avatar_path text)
language sql stable security invoker set search_path='' as $$ select * from private.task_chat_people(p_task_ids); $$;
revoke all on function public.task_chat_people(uuid[]) from public,anon;
grant execute on function public.task_chat_people(uuid[]) to authenticated;

create function private.notify_connection_call() returns trigger language plpgsql security definer set search_path='' as $$
declare recipient uuid; label text;
begin
  label:=initcap(new.kind)||' call';
  select case when c.customer_id=new.caller_id then c.hero_id else c.customer_id end into recipient
    from public.hero_connections c where c.id=new.connection_id;
  if tg_op='INSERT' then
    insert into public.notifications(user_id,channel,template_key,title,body,data,status,deduplication_key)
      values(recipient,'in_app','connection_call','Incoming '||new.kind||' call','Your connection is calling. Open the conversation to answer.',
        jsonb_build_object('connection_id',new.connection_id,'connection_call_id',new.id,'kind',new.kind),'sent','connection-call:'||new.id::text);
  else
    update public.notifications set title=case when new.status='active' then label||' answered'
        when new.status='declined' then label||' declined' when old.status='ringing' then 'Missed '||new.kind||' call' else label||' ended' end,
      body=case when new.status='active' then 'The call was answered.' when new.status='declined' then 'You declined this call.'
        when old.status='ringing' then 'The call ended before it was answered. Open the chat to call back.' else 'Open your conversation to stay in touch.' end,
      read_at=case when new.status in ('active','declined') then coalesce(read_at,now()) else read_at end
      where user_id=recipient and channel='in_app' and deduplication_key='connection-call:'||new.id::text;
  end if;
  return new;
end $$;
revoke all on function private.notify_connection_call() from public,anon,authenticated;
create trigger connection_call_notification after insert or update of status on public.connection_calls for each row execute function private.notify_connection_call();

create function private.update_task_call_notice() returns trigger language plpgsql security definer set search_path='' as $$
begin
  update public.notifications set title=case when new.status='active' then initcap(new.kind)||' call answered'
      when old.status='ringing' then 'Missed '||new.kind||' call' else initcap(new.kind)||' call ended' end,
    body=case when new.status='active' then 'The call was answered.' when old.status='ringing' then 'The call ended before it was answered.' else 'The call has ended. Open your task conversation to follow up.' end,
    read_at=case when new.status='active' then coalesce(read_at,now()) else read_at end
    where template_key='incoming_task_call' and data->>'call_id'=new.id::text;
  return new;
end $$;
revoke all on function private.update_task_call_notice() from public,anon,authenticated;
create trigger task_call_notice_status after update of status on public.call_sessions for each row when(old.status is distinct from new.status) execute function private.update_task_call_notice();
notify pgrst,'reload schema';

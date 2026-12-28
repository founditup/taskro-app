-- Extend existing private media access; all participant and payment gates remain.
alter table public.direct_messages drop constraint if exists direct_messages_kind_check;
alter table public.direct_messages add constraint direct_messages_kind_check check(kind in ('text','voice','image','video'));

update storage.buckets set allowed_mime_types=array(select distinct unnest(coalesce(allowed_mime_types,array[]::text[]) || array['video/mp4','video/webm']))
where id in ('connection-chat-media','task-chat-media');

drop policy direct_messages_insert on public.direct_messages;
create policy direct_messages_insert on public.direct_messages for insert to authenticated
with check(sender_id=(select auth.uid()) and private.can_write_connection_chat(connection_id)
  and not private.contains_phone_contact(body)
  and ((kind='text' and attachment_path is null and attachment_mime is null)
    or (kind in ('image','voice','video') and split_part(attachment_path,'/',1)=(select auth.uid())::text
      and split_part(attachment_path,'/',2)=connection_id::text
      and attachment_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp|mp3|mp4|m4a|aac|wav|ogg|webm)$'
      and private.owned_upload_mime('connection-chat-media',attachment_path)=attachment_mime
      and ((kind='image' and attachment_mime in ('image/jpeg','image/png','image/webp'))
        or (kind='voice' and attachment_mime in ('audio/mpeg','audio/mp4','audio/aac','audio/wav','audio/ogg','audio/webm'))
        or (kind='video' and attachment_mime in ('video/mp4','video/webm'))))));

drop policy messages_insert on public.messages;
create policy messages_insert on public.messages for insert to authenticated
with check(sender_id=(select auth.uid()) and private.can_write_task_chat(conversation_id)
  and location is null and deleted_at is null and (body is null or char_length(body)<=5000)
  and ((kind='text' and char_length(btrim(coalesce(body,''))) between 1 and 5000 and attachment_path is null)
    or (kind in ('image','voice','file') and split_part(attachment_path,'/',1)=(select auth.uid())::text
      and split_part(attachment_path,'/',2)=conversation_id::text
      and ((kind='image' and private.owned_upload_mime('task-chat-media',attachment_path) in ('image/jpeg','image/png','image/webp'))
        or (kind='voice' and private.owned_upload_mime('task-chat-media',attachment_path) in ('audio/mpeg','audio/mp4','audio/aac','audio/wav','audio/ogg','audio/webm'))
        or (kind='file' and private.owned_upload_mime('task-chat-media',attachment_path) in ('video/mp4','video/webm'))))));

create or replace function private.notify_direct_message()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_recipient uuid;
begin
  select case when c.customer_id=new.sender_id then c.hero_id else c.customer_id end
    into v_recipient from public.hero_connections c where c.id=new.connection_id;
  insert into public.notifications(user_id,channel,template_key,title,body,data,status,deduplication_key)
  values(v_recipient,'in_app','direct_message','New connection message',
    case when new.kind='voice' then 'An audio message is waiting for you.'
      when new.kind='image' then 'A photo was shared with you.'
      when new.kind='video' then 'A video was shared with you.' else 'A new message is waiting for you.' end,
    jsonb_build_object('connection_id',new.connection_id,'message_id',new.id),'sent','direct-message:'||new.id::text);
  return new;
end $$;
notify pgrst, 'reload schema';

-- Consent changed: connection chat now has saved history and offline delivery.
create function private.can_write_connection_chat(p_connection_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.hero_connections c
    join public.profiles customer on customer.id=c.customer_id
    join public.profiles hero on hero.id=c.hero_id
    where c.id=p_connection_id and c.status='accepted'
      and (select auth.uid()) in (c.customer_id,c.hero_id)
      and customer.status='active' and hero.status='active');
$$;
revoke all on function private.can_write_connection_chat(uuid) from public,anon;
grant execute on function private.can_write_connection_chat(uuid) to authenticated;

create function private.contains_phone_contact(p_text text)
returns boolean language sql immutable set search_path = '' as $$
  select translate(translate(normalize(coalesce(p_text,''),NFKC),U&'\200B\200C\200D\FEFF',''),
      '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹०१२३४५६७८९௦௧௨௩௪௫௬௭௮௯',
      '0123456789012345678901234567890123456789') ~* '([0-9][[:space:]().+-]*){10,}|tel:|wa\.me/|api\.whatsapp\.com/send|whatsapp://'
    or coalesce(p_text,'') ~* '(\m(zero|one|two|three|four|five|six|seven|eight|nine)\M[[:space:],.-]*){7,}';
$$;
revoke all on function private.contains_phone_contact(text) from public,anon;
grant execute on function private.contains_phone_contact(text) to authenticated;

alter table public.direct_messages
  add column kind text not null default 'text' check(kind in ('text','voice','image')),
  add column attachment_path text,
  add column attachment_mime text;
alter table public.direct_messages drop constraint if exists direct_messages_body_check;
alter table public.direct_messages add constraint direct_messages_body_check
  check(char_length(body)<=5000 and (kind<>'text' or char_length(btrim(body))>=1));
alter table public.direct_messages add constraint direct_messages_contact_check
  check(not private.contains_phone_contact(body)) not valid;
create index direct_messages_attachment_idx on public.direct_messages(attachment_path) where attachment_path is not null;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('connection-chat-media','connection-chat-media',false,10485760,
  array['image/jpeg','image/png','image/webp','audio/mpeg','audio/mp4','audio/aac','audio/wav','audio/ogg','audio/webm'])
on conflict(id) do nothing;
drop policy direct_messages_insert on public.direct_messages;
create policy direct_messages_insert on public.direct_messages for insert to authenticated
with check(sender_id=(select auth.uid()) and private.can_write_connection_chat(connection_id)
  and not private.contains_phone_contact(body)
  and ((kind='text' and attachment_path is null and attachment_mime is null)
    or (kind in ('image','voice') and split_part(attachment_path,'/',1)=(select auth.uid())::text
      and split_part(attachment_path,'/',2)=connection_id::text
      and attachment_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp|mp3|m4a|aac|wav|ogg|webm)$'
      and private.owned_upload_mime('connection-chat-media',attachment_path)=attachment_mime
      and ((kind='image' and attachment_mime in ('image/jpeg','image/png','image/webp'))
        or (kind='voice' and attachment_mime in ('audio/mpeg','audio/mp4','audio/aac','audio/wav','audio/ogg','audio/webm'))))));
grant insert on public.direct_messages to authenticated;

create policy connection_chat_media_insert on storage.objects for insert to authenticated
with check(bucket_id='connection-chat-media' and (storage.foldername(name))[1]=(select auth.uid())::text
  and exists(select 1 from public.hero_connections c where c.id::text=(storage.foldername(name))[2]
    and private.can_write_connection_chat(c.id)));
create policy connection_chat_media_select on storage.objects for select to authenticated
using(bucket_id='connection-chat-media' and (owner_id=(select auth.uid())::text
  or exists(select 1 from public.direct_messages m where m.attachment_path=name)));
create policy connection_chat_media_orphan_delete on storage.objects for delete to authenticated
using(bucket_id='connection-chat-media' and owner_id=(select auth.uid())::text
  and not exists(select 1 from public.direct_messages m where m.attachment_path=name));

create or replace function private.notify_direct_message()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_recipient uuid;
begin
  select case when c.customer_id=new.sender_id then c.hero_id else c.customer_id end
    into v_recipient from public.hero_connections c where c.id=new.connection_id;
  insert into public.notifications(user_id,channel,template_key,title,body,data,status,deduplication_key)
  values(v_recipient,'in_app','direct_message','New connection message',
    case when new.kind='voice' then 'An audio message is waiting for you.'
      when new.kind='image' then 'A photo was shared with you.' else 'A new message is waiting for you.' end,
    jsonb_build_object('connection_id',new.connection_id,'message_id',new.id),'sent','direct-message:'||new.id::text);
  return new;
end $$;

do $$ begin
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime'
    and schemaname='public' and tablename='direct_messages') then
    alter publication supabase_realtime add table public.direct_messages;
  end if;
end $$;

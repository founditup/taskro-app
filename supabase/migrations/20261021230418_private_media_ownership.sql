-- Checking Storage from an INSERT policy otherwise expands Storage's metadata
-- SELECT policy back onto the table being inserted, causing RLS recursion.
create or replace function private.owned_upload_mime(p_bucket text,p_path text)
returns text language sql stable security definer set search_path = '' as $$
  select o.metadata->>'mimetype' from storage.objects o
  where o.bucket_id=p_bucket and o.name=p_path and o.owner_id=(select auth.uid())::text
    and (select auth.uid()) is not null;
$$;
revoke all on function private.owned_upload_mime(text,text) from public,anon;
grant execute on function private.owned_upload_mime(text,text) to authenticated;

drop policy task_media_insert on public.task_media;
create policy task_media_insert on public.task_media for insert to authenticated
with check(uploaded_by=(select auth.uid()) and split_part(storage_path,'/',1)=(select auth.uid())::text
  and split_part(storage_path,'/',2)=task_id::text
  and exists(select 1 from public.tasks t where t.id=task_id and t.customer_id=(select auth.uid()))
  and private.owned_upload_mime('task-request-media',storage_path)=mime_type);

drop policy quote_media_insert on public.quote_media;
create policy quote_media_insert on public.quote_media for insert to authenticated
with check(uploaded_by=(select auth.uid()) and split_part(storage_path,'/',1)=(select auth.uid())::text
  and split_part(storage_path,'/',2)=quote_id::text
  and exists(select 1 from public.task_quotes q where q.id=quote_id and q.hero_id=(select auth.uid()) and q.status='pending')
  and private.owned_upload_mime('quote-proposal-audio',storage_path)=mime_type);

drop policy messages_insert on public.messages;
create policy messages_insert on public.messages for insert to authenticated
with check(sender_id=(select auth.uid()) and private.can_write_task_chat(conversation_id)
  and location is null and deleted_at is null and (body is null or char_length(body)<=5000)
  and ((kind='text' and char_length(btrim(coalesce(body,''))) between 1 and 5000 and attachment_path is null)
    or (kind in ('image','voice') and split_part(attachment_path,'/',1)=(select auth.uid())::text
      and split_part(attachment_path,'/',2)=conversation_id::text
      and ((kind='image' and private.owned_upload_mime('task-chat-media',attachment_path) in ('image/jpeg','image/png','image/webp'))
        or (kind='voice' and private.owned_upload_mime('task-chat-media',attachment_path) in ('audio/mpeg','audio/mp4','audio/aac','audio/wav','audio/ogg','audio/webm'))))));

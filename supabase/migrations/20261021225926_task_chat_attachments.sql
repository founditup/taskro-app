-- Private task communication belongs to the customer and the selected worker.
create or replace function private.can_read_task_chat(p_conversation_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.conversations c join public.tasks t on t.id=c.task_id
    join public.conversation_participants cp on cp.conversation_id=c.id
    join public.profiles p on p.id=cp.user_id
    where c.id=p_conversation_id and cp.user_id=(select auth.uid())
      and p.status='active' and cp.user_id in (t.customer_id,t.assigned_hero_id));
$$;
revoke all on function private.can_read_task_chat(uuid) from public,anon;
grant execute on function private.can_read_task_chat(uuid) to authenticated;

create or replace function private.can_write_task_chat(p_conversation_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.can_read_task_chat(p_conversation_id) and exists(
    select 1 from public.conversations c join public.tasks t on t.id=c.task_id
    where c.id=p_conversation_id and c.closed_at is null and t.assigned_hero_id is not null
      and t.status not in ('draft','payment_pending','cancelled','expired','failed','refunded')
      and (t.payment_method='cash' or exists(select 1 from public.payments p
        where p.task_id=t.id and p.kind='task_charge' and p.status='captured'
          and p.captured_paise>p.refunded_paise)));
$$;
revoke all on function private.can_write_task_chat(uuid) from public,anon;
grant execute on function private.can_write_task_chat(uuid) to authenticated;

create or replace function private.can_access_task_call(p_task_id uuid,p_customer_id uuid,p_hero_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.tasks t join public.conversations c on c.task_id=t.id
    where t.id=p_task_id and t.customer_id=p_customer_id and t.assigned_hero_id=p_hero_id
      and (select auth.uid()) in (t.customer_id,t.assigned_hero_id)
      and t.status in ('assigned','accepted','en_route','arrived','started','in_progress','proof_submitted','awaiting_confirmation')
      and private.can_write_task_chat(c.id));
$$;

create or replace function public.task_communication_access(p_task_id uuid)
returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare v_task public.tasks; v_conversation uuid; v_chat boolean;
begin
  select * into v_task from public.tasks where id=p_task_id
    and (select auth.uid()) in (customer_id,assigned_hero_id);
  if not found then raise exception 'This task is not available to your account' using errcode='42501'; end if;
  select id into v_conversation from public.conversations where task_id=p_task_id;
  v_chat := coalesce(private.can_write_task_chat(v_conversation),false);
  return jsonb_build_object('can_chat',v_chat,
    'can_call',coalesce(private.can_access_task_call(v_task.id,v_task.customer_id,v_task.assigned_hero_id),false),
    'reason',case when v_chat then null when v_task.assigned_hero_id is null then 'Choose a TaskHero to open your conversation.'
      when v_task.payment_method='online' and v_task.status not in ('cancelled','expired','failed','refunded')
        then 'Chat opens after your online payment is confirmed and the conversation is active.'
      else 'This conversation is read-only.' end);
end $$;
revoke all on function public.task_communication_access(uuid) from public,anon;
grant execute on function public.task_communication_access(uuid) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('task-chat-media','task-chat-media',false,10485760,
  array['image/jpeg','image/png','image/webp','audio/mpeg','audio/mp4','audio/aac','audio/wav','audio/ogg','audio/webm'])
on conflict(id) do nothing;
create index if not exists messages_attachment_path_idx on public.messages(attachment_path)
  where attachment_path is not null;

drop policy messages_select on public.messages;
create policy messages_select on public.messages for select to authenticated
using(private.can_read_task_chat(conversation_id) or private.is_admin(array['support','operations']::public.admin_role[]));
drop policy messages_insert on public.messages;
create policy messages_insert on public.messages for insert to authenticated
with check(sender_id=(select auth.uid()) and private.can_write_task_chat(conversation_id)
  and location is null and deleted_at is null
  and (body is null or char_length(body)<=5000)
  and ((kind='text' and char_length(btrim(coalesce(body,''))) between 1 and 5000 and attachment_path is null)
    or (kind in ('image','voice') and split_part(attachment_path,'/',1)=(select auth.uid())::text
      and split_part(attachment_path,'/',2)=conversation_id::text
      and exists(select 1 from storage.objects o where o.bucket_id='task-chat-media'
        and o.name=attachment_path and o.owner_id=(select auth.uid())::text
        and ((kind='image' and o.metadata->>'mimetype' in ('image/jpeg','image/png','image/webp'))
          or (kind='voice' and o.metadata->>'mimetype' in ('audio/mpeg','audio/mp4','audio/aac','audio/wav','audio/ogg','audio/webm')))))));

create policy task_chat_media_insert on storage.objects for insert to authenticated
with check(bucket_id='task-chat-media' and (storage.foldername(name))[1]=(select auth.uid())::text
  and exists(select 1 from public.conversations c where c.id::text=(storage.foldername(name))[2]
    and private.can_write_task_chat(c.id)));
create policy task_chat_media_select on storage.objects for select to authenticated
using(bucket_id='task-chat-media' and (owner_id=(select auth.uid())::text
  or exists(select 1 from public.messages m where m.attachment_path=name and m.deleted_at is null)));
create policy task_chat_media_delete_orphan on storage.objects for delete to authenticated
using(bucket_id='task-chat-media' and owner_id=(select auth.uid())::text
  and not exists(select 1 from public.messages m where m.attachment_path=name));

create or replace function private.notify_task_message()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_recipient uuid; v_task uuid;
begin
  select t.id,case when t.customer_id=new.sender_id then t.assigned_hero_id else t.customer_id end
    into v_task,v_recipient from public.tasks t join public.conversations c on c.task_id=t.id
    where c.id=new.conversation_id;
  if v_recipient is not null then
    insert into public.notifications(user_id,channel,template_key,title,body,data,status,deduplication_key)
    values(v_recipient,'in_app','task_message','New task message',
      case when new.kind='image' then 'A photo was shared' when new.kind='voice' then 'An audio file was shared' else left(new.body,120) end,
      jsonb_build_object('task_id',v_task,'conversation_id',new.conversation_id),'sent','task-message:'||new.id::text);
  end if;
  return new;
end $$;
revoke all on function private.notify_task_message() from public,anon,authenticated;
create trigger notify_task_message after insert on public.messages for each row execute function private.notify_task_message();

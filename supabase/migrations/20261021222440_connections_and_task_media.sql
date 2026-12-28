-- Direct customer/TaskHero connections are separate from assignment-scoped chats.
create table public.hero_connections (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles(id) on delete cascade,
  hero_id uuid not null references public.hero_profiles(user_id) on delete cascade,
  requested_by uuid not null references public.profiles(id),
  status text not null default 'pending' check (status in ('pending','accepted','declined','blocked')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (customer_id <> hero_id),
  check (requested_by = customer_id),
  unique (customer_id, hero_id)
);
create index hero_connections_hero_status_idx on public.hero_connections(hero_id,status,created_at desc);
create index hero_connections_customer_status_idx on public.hero_connections(customer_id,status,created_at desc);
create index hero_connections_requested_by_idx on public.hero_connections(requested_by);
alter table public.hero_connections enable row level security;
revoke all on public.hero_connections from anon,authenticated;
grant select,insert on public.hero_connections to authenticated;
grant update(status) on public.hero_connections to authenticated;
create policy hero_connections_select on public.hero_connections for select to authenticated
  using (customer_id=(select auth.uid()) or hero_id=(select auth.uid()) or private.is_admin(array['support','operations']::public.admin_role[]));
create policy hero_connections_request on public.hero_connections for insert to authenticated
  with check (customer_id=(select auth.uid()) and requested_by=(select auth.uid()) and status='pending'
    and exists (select 1 from public.profiles p where p.id=customer_id and p.role='customer' and p.status='active')
    and exists (select 1 from public.hero_profiles h join public.profiles p on p.id=h.user_id
      where h.user_id=hero_id and h.kyc_status='approved' and p.status='active' and p.role='hero'));
create policy hero_connections_hero_response on public.hero_connections for update to authenticated
  using (hero_id=(select auth.uid()) and status='pending')
  with check (hero_id=(select auth.uid()) and status in ('accepted','declined','blocked'));
create policy hero_connections_customer_cancel on public.hero_connections for update to authenticated
  using (customer_id=(select auth.uid()) and status='pending')
  with check (customer_id=(select auth.uid()) and status='declined');

-- A hero may see the name of a customer only after that customer accepted a
-- direct connection. Keep the lookup outside profiles RLS to avoid recursion.
create function private.is_connected_customer(p_customer_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.hero_connections c
    where c.customer_id=p_customer_id and c.hero_id=(select auth.uid()) and c.status='accepted');
$$;
revoke all on function private.is_connected_customer(uuid) from public,anon;
grant execute on function private.is_connected_customer(uuid) to authenticated;
create policy profiles_connected_customer_select on public.profiles for select to authenticated
  using (private.is_connected_customer(id));

create table public.direct_messages (
  id uuid primary key default gen_random_uuid(),
  connection_id uuid not null references public.hero_connections(id) on delete cascade,
  sender_id uuid not null references public.profiles(id),
  body text not null check (char_length(btrim(body)) between 1 and 5000),
  client_message_id uuid not null,
  created_at timestamptz not null default now(),
  unique (sender_id,client_message_id)
);
create index direct_messages_connection_created_idx on public.direct_messages(connection_id,created_at desc);
create index direct_messages_sender_idx on public.direct_messages(sender_id);
alter table public.direct_messages enable row level security;
revoke all on public.direct_messages from anon,authenticated;
grant select,insert on public.direct_messages to authenticated;
create policy direct_messages_select on public.direct_messages for select to authenticated
  using (exists (select 1 from public.hero_connections c where c.id=connection_id
    and c.status='accepted' and (c.customer_id=(select auth.uid()) or c.hero_id=(select auth.uid())))
    or private.is_admin(array['support','operations']::public.admin_role[]));
create policy direct_messages_insert on public.direct_messages for insert to authenticated
  with check (sender_id=(select auth.uid()) and exists(select 1 from public.hero_connections c
    where c.id=connection_id and c.status='accepted'
      and (c.customer_id=(select auth.uid()) or c.hero_id=(select auth.uid()))));

create function private.notify_connection_activity()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op='INSERT' then
    insert into public.notifications(user_id,channel,template_key,title,body,data,status,deduplication_key)
    values(new.hero_id,'in_app','connection_request','New connection request',
      'A customer would like to chat with you',jsonb_build_object('connection_id',new.id),
      'sent','connection-request:'||new.id::text);
  elsif new.status='accepted' and old.status is distinct from new.status then
    insert into public.notifications(user_id,channel,template_key,title,body,data,status,deduplication_key)
    values(new.customer_id,'in_app','connection_accepted','You can now chat',
      'A TaskHero accepted your connection request',jsonb_build_object('connection_id',new.id),
      'sent','connection-accepted:'||new.id::text);
  end if;
  return new;
end $$;
revoke all on function private.notify_connection_activity() from public,anon,authenticated;
create trigger notify_connection_activity after insert or update of status on public.hero_connections
for each row execute function private.notify_connection_activity();

create function private.notify_direct_message()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_recipient uuid;
begin
  select case when c.customer_id=new.sender_id then c.hero_id else c.customer_id end
    into v_recipient from public.hero_connections c where c.id=new.connection_id;
  insert into public.notifications(user_id,channel,template_key,title,body,data,status,deduplication_key)
  values(v_recipient,'in_app','direct_message','New chat message',left(new.body,120),
    jsonb_build_object('connection_id',new.connection_id,'message_id',new.id),
    'sent','direct-message:'||new.id::text);
  return new;
end $$;
revoke all on function private.notify_direct_message() from public,anon,authenticated;
create trigger notify_direct_message after insert on public.direct_messages
for each row execute function private.notify_direct_message();

-- Task briefs and quote voice notes are private, path-bound, size-limited files.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
  ('task-request-media','task-request-media',false,26214400,
    array['audio/mpeg','audio/mp4','audio/x-m4a','audio/aac','audio/wav','audio/webm','audio/ogg','video/mp4','video/quicktime','video/webm']),
  ('quote-proposal-audio','quote-proposal-audio',false,26214400,
    array['audio/mpeg','audio/mp4','audio/x-m4a','audio/aac','audio/wav','audio/webm','audio/ogg'])
on conflict (id) do nothing;

create table public.task_media (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  uploaded_by uuid not null references public.profiles(id),
  kind text not null check(kind in ('audio','video')),
  storage_path text not null unique,
  mime_type text not null,
  size_bytes bigint not null check(size_bytes > 0 and size_bytes <= 26214400),
  created_at timestamptz not null default now(),
  check((kind='audio' and mime_type in ('audio/mpeg','audio/mp4','audio/x-m4a','audio/aac','audio/wav','audio/webm','audio/ogg'))
    or (kind='video' and mime_type in ('video/mp4','video/quicktime','video/webm')))
);
create index task_media_task_created_idx on public.task_media(task_id,created_at desc);
create index task_media_uploaded_by_idx on public.task_media(uploaded_by);
alter table public.task_media enable row level security;
revoke all on public.task_media from anon,authenticated;
grant select,insert on public.task_media to authenticated;
create policy task_media_select on public.task_media for select to authenticated
  using (exists(select 1 from public.tasks t where t.id=task_id and
    (t.customer_id=(select auth.uid()) or t.assigned_hero_id=(select auth.uid())
      or private.is_admin(array['support','operations']::public.admin_role[])
      or (t.status in ('requested','finding_hero') and exists(
        select 1 from public.hero_profiles h where h.user_id=(select auth.uid())
          and h.kyc_status='approved' and h.is_online)))));
create policy task_media_insert on public.task_media for insert to authenticated
  with check (uploaded_by=(select auth.uid())
    and split_part(storage_path,'/',1)=(select auth.uid())::text
    and split_part(storage_path,'/',2)=task_id::text
    and exists(select 1 from public.tasks t where t.id=task_id and t.customer_id=(select auth.uid()))
    and exists(select 1 from storage.objects o where o.bucket_id='task-request-media'
      and o.name=storage_path and o.owner_id=(select auth.uid())::text));

create table public.quote_media (
  id uuid primary key default gen_random_uuid(),
  quote_id uuid not null unique references public.task_quotes(id) on delete cascade,
  uploaded_by uuid not null references public.profiles(id),
  storage_path text not null unique,
  mime_type text not null check(mime_type in
    ('audio/mpeg','audio/mp4','audio/x-m4a','audio/aac','audio/wav','audio/webm','audio/ogg')),
  size_bytes bigint not null check(size_bytes > 0 and size_bytes <= 26214400),
  created_at timestamptz not null default now()
);
create index quote_media_uploaded_by_idx on public.quote_media(uploaded_by);
alter table public.quote_media enable row level security;
revoke all on public.quote_media from anon,authenticated;
grant select,insert on public.quote_media to authenticated;
create policy quote_media_select on public.quote_media for select to authenticated
  using (exists(select 1 from public.task_quotes q join public.tasks t on t.id=q.task_id
    where q.id=quote_id and (q.hero_id=(select auth.uid()) or t.customer_id=(select auth.uid())
      or private.is_admin(array['support','operations']::public.admin_role[]))));
create policy quote_media_insert on public.quote_media for insert to authenticated
  with check (uploaded_by=(select auth.uid())
    and split_part(storage_path,'/',1)=(select auth.uid())::text
    and split_part(storage_path,'/',2)=quote_id::text
    and exists(select 1 from public.task_quotes q where q.id=quote_id
      and q.hero_id=(select auth.uid()) and q.status='pending')
    and exists(select 1 from storage.objects o where o.bucket_id='quote-proposal-audio'
      and o.name=storage_path and o.owner_id=(select auth.uid())::text));

create policy task_request_media_insert on storage.objects for insert to authenticated
  with check(bucket_id='task-request-media'
    and (storage.foldername(name))[1]=(select auth.uid())::text
    and exists(select 1 from public.tasks t where t.id::text=(storage.foldername(name))[2]
      and t.customer_id=(select auth.uid())));
create policy task_request_media_select on storage.objects for select to authenticated
  using(bucket_id='task-request-media' and
    ((storage.foldername(name))[1]=(select auth.uid())::text
      or exists(select 1 from public.task_media m where m.storage_path=name)));
create policy quote_proposal_audio_insert on storage.objects for insert to authenticated
  with check(bucket_id='quote-proposal-audio'
    and (storage.foldername(name))[1]=(select auth.uid())::text
    and exists(select 1 from public.task_quotes q where q.id::text=(storage.foldername(name))[2]
      and q.hero_id=(select auth.uid()) and q.status='pending'));
create policy quote_proposal_audio_select on storage.objects for select to authenticated
  using(bucket_id='quote-proposal-audio' and
    ((storage.foldername(name))[1]=(select auth.uid())::text
      or exists(select 1 from public.quote_media m where m.storage_path=name)));

-- Realtime sends only rows each subscriber may SELECT under the policies above.
alter publication supabase_realtime add table public.hero_connections,public.direct_messages,
  public.task_media,public.quote_media;

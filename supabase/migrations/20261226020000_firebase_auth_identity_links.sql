-- Firebase verifies identity; Supabase remains the owner of application profiles.
-- Only the trusted server may look up or bind identities after verifying ID tokens.
begin;

create table private.firebase_auth_identities (
 firebase_uid text primary key check (char_length(firebase_uid) between 1 and 128 and length(trim(firebase_uid))>0),
 user_id uuid not null references public.profiles(id),
 created_at timestamptz not null default now()
);
create index firebase_auth_identities_user_id on private.firebase_auth_identities(user_id);
alter table private.firebase_auth_identities enable row level security;
revoke all on private.firebase_auth_identities from public,anon,authenticated,service_role;

create function public.firebase_identity_lookup(p_uid text,p_email text default null,p_phone text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 linked uuid; emails uuid[]; phones uuid[]; digits text; normalized_phone text;
begin
 if p_uid is null or char_length(p_uid) not between 1 and 128 or length(trim(p_uid))=0 then
  raise exception using errcode='22023',message='Invalid Firebase identity.';
 end if;
 -- Existing links are immutable; disabled accounts remain visible so the server
 -- can reject access rather than creating a second account for the identity.
 select i.user_id into linked from private.firebase_auth_identities i
 join public.profiles p on p.id=i.user_id join auth.users u on u.id=p.id
 where i.firebase_uid=p_uid and p.deleted_at is null and p.status<>'deleted' and u.deleted_at is null;
 if nullif(trim(p_email),'') is not null then
  select array_agg(u.id order by u.id) into emails from auth.users u
  join public.profiles p on p.id=u.id
  where lower(trim(u.email))=lower(trim(p_email))
   and u.deleted_at is null and p.deleted_at is null and p.status<>'deleted';
  if cardinality(emails)>1 then raise exception using errcode='21000',message='Email matches more than one account.'; end if;
 end if;
 digits:=regexp_replace(coalesce(p_phone,''),'[^0-9]','','g');
 normalized_phone:=case when digits ~ '^[6-9][0-9]{9}$' then '+91'||digits
  when digits ~ '^91[6-9][0-9]{9}$' then '+'||digits else null end;
 if normalized_phone is not null then
  select array_agg(p.id order by p.id) into phones from public.profiles p join auth.users u on u.id=p.id
  where p.deleted_at is null and p.status<>'deleted' and u.deleted_at is null
   and case
    when regexp_replace(coalesce(p.phone,''),'[^0-9]','','g') ~ '^[6-9][0-9]{9}$'
     then '+91'||regexp_replace(p.phone,'[^0-9]','','g')
    when regexp_replace(coalesce(p.phone,''),'[^0-9]','','g') ~ '^91[6-9][0-9]{9}$'
     then '+'||regexp_replace(p.phone,'[^0-9]','','g')
    else null end=normalized_phone;
  -- Legacy differently formatted duplicates must never be resolved arbitrarily.
  if cardinality(phones)>1 then raise exception using errcode='21000',message='Phone matches more than one account.'; end if;
 end if;
 -- These are independent facts, not a merge/link instruction. In particular a
 -- phone match does not prove an existing profile previously verified that phone.
 return jsonb_build_object('linked_user_id',linked,'email_user_id',emails[1],'phone_user_id',phones[1]);
end $$;

create function public.bind_firebase_identity(p_uid text,p_user_id uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare bound uuid;
begin
 if p_uid is null or char_length(p_uid) not between 1 and 128 or length(trim(p_uid))=0 or p_user_id is null then
  raise exception using errcode='22023',message='Invalid Firebase identity binding.';
 end if;
 -- SHARE locks keep active/deletion eligibility unchanged through the insert.
 perform 1 from public.profiles p join auth.users u on u.id=p.id
 where p.id=p_user_id and p.status='active' and p.deleted_at is null and u.deleted_at is null
 for share of p,u;
 if not found then raise exception using errcode='42501',message='An active account is required.'; end if;
 insert into private.firebase_auth_identities(firebase_uid,user_id) values(p_uid,p_user_id)
 on conflict(firebase_uid) do update set firebase_uid=excluded.firebase_uid
 where private.firebase_auth_identities.user_id=excluded.user_id
 returning user_id into bound;
 -- Concurrent inserts serialize on the UID's unique index. No UPDATE ever changes user_id.
 if bound is null then raise exception using errcode='23505',message='Firebase identity is already linked to another account.'; end if;
 return bound;
end $$;

revoke all on function public.firebase_identity_lookup(text,text,text) from public,anon,authenticated,service_role;
revoke all on function public.bind_firebase_identity(text,uuid) from public,anon,authenticated,service_role;
grant execute on function public.firebase_identity_lookup(text,text,text) to service_role;
grant execute on function public.bind_firebase_identity(text,uuid) to service_role;

-- Preserve event keys, payloads, trimming, deduplication and all recipient logic.
-- Phone-only users' internal addresses must never reach the provider queue.
create or replace function private.enqueue_task_email(t public.tasks,target uuid,address text,kind text,suffix text default '')
returns void language sql security definer set search_path='' as $$
 insert into public.task_email_outbox(task_id,recipient_id,recipient_email,event_key,template,payload)
 select t.id,target,lower(trim(address)),t.id::text||':'||kind||':'||lower(trim(address))||':'||suffix,kind,
 jsonb_build_object('task_number',t.task_number,'title',t.title)
 where address is not null and position('@' in address)>1
  and lower(trim(address)) !~ '\.invalid$'
 on conflict(event_key) do nothing;
$$;
revoke all on function private.enqueue_task_email(public.tasks,uuid,text,text,text) from public,anon,authenticated,service_role;
notify pgrst,'reload schema';
commit;

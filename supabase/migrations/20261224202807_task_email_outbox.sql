-- Forward-only transactional outbox. Intentionally does not scan historical tasks.
create table public.task_email_outbox (
 id uuid primary key default gen_random_uuid(),
 task_id uuid not null references public.tasks(id) on delete cascade,
 recipient_id uuid references public.profiles(id) on delete cascade,
 recipient_email text not null,
 event_key text not null unique,
 template text not null check(template in ('customer_submitted','customer_assigned','hero_available','admin_submitted')),
 payload jsonb not null,
 status text not null default 'pending' check(status in ('pending','processing','sent','dead','suppressed')),
 attempts integer not null default 0,
 available_at timestamptz not null default now(),
 lease_token uuid,
 lease_until timestamptz,
 first_attempt_at timestamptz,
 provider_id text,
 last_error text,
 created_at timestamptz not null default now(),
 sent_at timestamptz
);
alter table public.task_email_outbox enable row level security;
revoke all on public.task_email_outbox from public,anon,authenticated;
grant all on public.task_email_outbox to service_role;
create index task_email_pending on public.task_email_outbox(available_at) where status in ('pending','processing');

create function private.enqueue_task_email(t public.tasks, target uuid, address text, kind text, suffix text default '')
returns void language sql security definer set search_path='' as $$
 insert into public.task_email_outbox(task_id,recipient_id,recipient_email,event_key,template,payload)
 select t.id,target,lower(trim(address)),t.id::text||':'||kind||':'||lower(trim(address))||':'||suffix,kind,
 jsonb_build_object('task_number',t.task_number,'title',t.title)
 where address is not null and position('@' in address)>1
 on conflict(event_key) do nothing;
$$;
revoke all on function private.enqueue_task_email(public.tasks,uuid,text,text,text) from public,anon,authenticated;

create function private.queue_task_event_emails() returns trigger
language plpgsql security definer set search_path='' as $$
declare r record;
begin
 if new.approval_requested_at is not null and old.approval_requested_at is null then
  select u.id,u.email into r from auth.users u join public.profiles p on p.id=u.id
   where u.id=new.customer_id and p.status='active' and p.deleted_at is null;
  perform private.enqueue_task_email(new,r.id,r.email,'customer_submitted');
  for r in select distinct u.id,u.email from public.admin_memberships a
    join public.profiles p on p.id=a.user_id join auth.users u on u.id=p.id
    where p.status='active' and p.deleted_at is null and a.role in ('super_admin','operations') loop
   perform private.enqueue_task_email(new,r.id,r.email,'admin_submitted');
  end loop;
  -- Operations mailbox receives each new submission even without an admin membership.
  perform private.enqueue_task_email(new,null,'taskroofficial@gmail.com','admin_submitted');
 end if;
 if new.approval_status='approved' and old.approval_status is distinct from new.approval_status
    and new.status in ('requested','finding_hero') and new.assigned_hero_id is null then
  for r in select u.id,u.email from public.hero_profiles h
    join public.profiles p on p.id=h.user_id join auth.users u on u.id=p.id
    where p.role='hero' and p.status='active' and p.deleted_at is null loop
   perform private.enqueue_task_email(new,r.id,r.email,'hero_available');
  end loop;
 end if;
 if new.assigned_hero_id is not null and new.assigned_hero_id is distinct from old.assigned_hero_id then
  select u.id,u.email into r from auth.users u join public.profiles p on p.id=u.id
    where u.id=new.customer_id and p.status='active' and p.deleted_at is null;
  perform private.enqueue_task_email(new,r.id,r.email,'customer_assigned',new.assigned_hero_id::text);
 end if;
 return new;
end $$;
revoke all on function private.queue_task_event_emails() from public,anon,authenticated;
create trigger task_email_events after update on public.tasks
 for each row execute function private.queue_task_event_emails();

create function public.claim_task_emails(p_limit integer default 10)
returns setof public.task_email_outbox language plpgsql security definer set search_path='' as $$
begin
 -- Never retry an ambiguous provider result outside its 24h idempotency window.
 update public.task_email_outbox set status='dead',last_error='retry_window_expired'
 where status in ('pending','processing') and first_attempt_at < now()-interval '20 hours'
   and (lease_until is null or lease_until<now());
 update public.task_email_outbox q set status='suppressed',last_error='recipient_or_task_inactive'
 where q.status in ('pending','processing') and (q.lease_until is null or q.lease_until<now()) and (
  (q.recipient_id is not null and not exists(select 1 from public.profiles p join auth.users u on u.id=p.id
   where p.id=q.recipient_id and p.status='active' and p.deleted_at is null and lower(u.email)=q.recipient_email))
  or (q.template='hero_available' and not exists(select 1 from public.profiles p join public.hero_profiles h on h.user_id=p.id where p.id=q.recipient_id and p.role='hero'))
  or (q.template='admin_submitted' and q.recipient_id is not null and not exists(select 1 from public.admin_memberships a where a.user_id=q.recipient_id and a.role in ('super_admin','operations')))
  or (q.template='hero_available' and not exists(select 1 from public.tasks t where t.id=q.task_id
    and t.approval_status='approved' and t.assigned_hero_id is null and t.status in ('requested','finding_hero')
    and (t.expires_at is null or t.expires_at>now())))
 );
 return query with candidates as (
  select q.id from public.task_email_outbox q where q.status in ('pending','processing')
   and q.available_at<=now() and (q.lease_until is null or q.lease_until<now())
   order by q.created_at for update skip locked limit greatest(1,least(p_limit,10))
 ) update public.task_email_outbox q set status='processing',attempts=q.attempts+1,
   first_attempt_at=coalesce(q.first_attempt_at,now()),lease_token=gen_random_uuid(),lease_until=now()+interval '5 minutes'
   from candidates c where q.id=c.id returning q.*;
end $$;

create function public.finish_task_email(p_id uuid,p_lease uuid,p_provider_id text default null,p_error text default null,p_permanent boolean default false)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 update public.task_email_outbox set
  status=case when p_provider_id is not null then 'sent' when p_permanent or attempts>=12 then 'dead' else 'pending' end,
  provider_id=p_provider_id,sent_at=case when p_provider_id is not null then now() end,
  last_error=left(p_error,250),lease_token=null,lease_until=null,
  available_at=now()+least(3600,power(2,least(attempts,10))::integer*30)*interval '1 second'
 where id=p_id and lease_token=p_lease and status='processing';
 return found;
end $$;
revoke all on function public.claim_task_emails(integer) from public,anon,authenticated;
revoke all on function public.finish_task_email(uuid,uuid,text,text,boolean) from public,anon,authenticated;
grant execute on function public.claim_task_emails(integer) to service_role;
grant execute on function public.finish_task_email(uuid,uuid,text,text,boolean) to service_role;
notify pgrst,'reload schema';

-- Separate from the customer's original brief. Apply via the normal release process.
begin;
create table public.task_hero_work_notes (
  task_id uuid primary key references public.tasks(id) on delete cascade,
  body text not null check (char_length(body) <= 4000),
  updated_by uuid not null references public.profiles(id),
  updated_at timestamptz not null default now(),
  version integer not null default 1 check (version > 0)
);
alter table public.task_hero_work_notes enable row level security;
revoke all on public.task_hero_work_notes from public, anon, authenticated, service_role;
grant select on public.task_hero_work_notes to authenticated;
create policy task_hero_work_notes_participant_read on public.task_hero_work_notes
for select to authenticated using (private.is_task_party(task_id) or private.is_admin(null));

-- RPC-only writes prevent actor/time/version spoofing and serialize with task transitions.
create function public.save_task_hero_work_notes(p_task_id uuid, p_body text, p_expected_version integer)
returns public.task_hero_work_notes language plpgsql security definer set search_path='' as $$
declare t public.tasks; n public.task_hero_work_notes;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='28000'; end if;
  select * into t from public.tasks where id=p_task_id for update;
  if not found or t.assigned_hero_id is distinct from auth.uid() then
    raise exception 'Only the assigned TaskHero may edit work notes' using errcode='42501';
  end if;
  perform 1 from public.profiles where id=auth.uid() and role='hero' and status='active' and deleted_at is null for share;
  if not found then raise exception 'An active TaskHero account is required' using errcode='42501'; end if;
  if t.accepted_at is null or t.status not in ('accepted','en_route','arrived','started','in_progress','proof_submitted','awaiting_confirmation') then
    raise exception 'Accept this task before editing work notes; closed tasks are read-only' using errcode='42501';
  end if;
  if p_body is null or char_length(p_body)>4000 then
    raise exception 'Work notes must contain at most 4000 characters' using errcode='22023';
  end if;
  select * into n from public.task_hero_work_notes where task_id=t.id for update;
  if p_expected_version is null or p_expected_version<>coalesce(n.version,0) then
    raise exception 'Work notes version conflict' using errcode='40001';
  end if;
  insert into public.task_hero_work_notes(task_id,body,updated_by,updated_at,version)
    values(t.id,btrim(p_body),auth.uid(),clock_timestamp(),1)
  on conflict(task_id) do update set body=excluded.body,updated_by=excluded.updated_by,
    updated_at=excluded.updated_at,version=public.task_hero_work_notes.version+1
  returning * into n;
  return n;
end $$;
revoke all on function public.save_task_hero_work_notes(uuid,text,integer) from public,anon,authenticated,service_role;
grant execute on function public.save_task_hero_work_notes(uuid,text,integer) to authenticated;
comment on table public.task_hero_work_notes is 'Participant-readable Hero work notes; customer task description is never modified.';
notify pgrst,'reload schema';
commit;

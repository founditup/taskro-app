-- Proposal only: apply after review. Cash remains a separate, available task method.
-- These records do not update public.payments, tasks, wallets, or ledger balances.
create table public.offline_payment_settings (
  id smallint primary key default 1 check (id = 1),
  is_active boolean not null default false,
  instructions text not null default '' check (length(instructions) <= 2000),
  payment_link text check (payment_link is null or (length(payment_link) <= 500 and payment_link ~* '^https://[^[:space:]]+$')),
  upi_vpa text check (upi_vpa is null or (length(upi_vpa) <= 100 and upi_vpa ~ '^[A-Za-z0-9._-]+@[A-Za-z0-9.-]+$')),
  upi_payee text check (upi_payee is null or length(upi_payee) between 2 and 100),
  version integer not null default 1,
  updated_by uuid references public.profiles(id),
  updated_at timestamptz not null default now(),
  check ((upi_vpa is null) = (upi_payee is null)),
  check (not is_active or (length(trim(instructions)) > 0 and (payment_link is not null or upi_vpa is not null)))
);
insert into public.offline_payment_settings (id) values (1);
alter table public.offline_payment_settings enable row level security;
revoke all on public.offline_payment_settings from anon, authenticated;
grant select on public.offline_payment_settings to authenticated;
create policy offline_settings_select on public.offline_payment_settings for select to authenticated
using (is_active or private.is_admin(null));

create table public.offline_payment_claims (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id),
  amount_paise bigint not null check (amount_paise > 0),
  payer_reference text not null check (length(trim(payer_reference)) between 4 and 120),
  proof_note text not null check (length(trim(proof_note)) between 10 and 2000),
  status text not null default 'submitted' check (status in ('submitted','verified','rejected')),
  submitted_by uuid not null references public.profiles(id),
  submitted_at timestamptz not null default now(),
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  review_note text,
  check ((status = 'submitted' and reviewed_by is null and reviewed_at is null and review_note is null)
      or (status <> 'submitted' and reviewed_by is not null and reviewed_at is not null and review_note is not null and length(trim(review_note)) >= 10)),
  unique (task_id, payer_reference)
);
create index offline_payment_claims_submitted_idx on public.offline_payment_claims(submitted_at desc) where status = 'submitted';
alter table public.offline_payment_claims enable row level security;
revoke all on public.offline_payment_claims from anon, authenticated;
grant select on public.offline_payment_claims to authenticated;
create policy offline_claims_admin_select on public.offline_payment_claims for select to authenticated
using (private.is_admin(array['finance','operations','support']::public.admin_role[]));

create function public.admin_save_offline_payment_settings(
  p_is_active boolean, p_instructions text, p_payment_link text,
  p_upi_vpa text, p_upi_payee text, p_expected_version integer
) returns public.offline_payment_settings language plpgsql security definer set search_path = '' as $$
declare v_settings public.offline_payment_settings;
begin
  if not private.is_admin(array['finance','operations']::public.admin_role[]) then
    raise exception 'Finance or operations administrator required' using errcode = '42501';
  end if;
  update public.offline_payment_settings
  set is_active = p_is_active,
      instructions = trim(coalesce(p_instructions, '')),
      payment_link = nullif(trim(coalesce(p_payment_link, '')), ''),
      upi_vpa = nullif(trim(coalesce(p_upi_vpa, '')), ''),
      upi_payee = nullif(trim(coalesce(p_upi_payee, '')), ''),
      version = version + 1, updated_by = auth.uid(), updated_at = now()
  where id = 1 and version = p_expected_version returning * into v_settings;
  if not found then raise exception 'Settings changed; reload and retry' using errcode = '40001'; end if;
  return v_settings;
end $$;
revoke all on function public.admin_save_offline_payment_settings(boolean,text,text,text,text,integer) from public, anon;
grant execute on function public.admin_save_offline_payment_settings(boolean,text,text,text,text,integer) to authenticated;

create function public.admin_submit_offline_payment_claim(
  p_task_id uuid, p_amount_paise bigint, p_payer_reference text, p_proof_note text
) returns public.offline_payment_claims language plpgsql security definer set search_path = '' as $$
declare v_task public.tasks; v_claim public.offline_payment_claims;
begin
  if not private.is_admin(array['finance']::public.admin_role[]) then
    raise exception 'Finance administrator required' using errcode = '42501';
  end if;
  select * into v_task from public.tasks where id = p_task_id;
  if not found or v_task.payment_method <> 'online' or v_task.status <> 'payment_pending' then
    raise exception 'An online task awaiting payment is required' using errcode = '22023';
  end if;
  if p_amount_paise is null or p_amount_paise <= 0
     or length(trim(coalesce(p_payer_reference, ''))) not between 4 and 120
     or length(trim(coalesce(p_proof_note, ''))) not between 10 and 2000 then
    raise exception 'Provide the transfer amount, payment reference, and proof note' using errcode = '22023';
  end if;
  insert into public.offline_payment_claims(task_id, amount_paise, payer_reference, proof_note, submitted_by)
  values (p_task_id, p_amount_paise, trim(p_payer_reference), trim(p_proof_note), auth.uid())
  returning * into v_claim;
  return v_claim;
end $$;
revoke all on function public.admin_submit_offline_payment_claim(uuid,bigint,text,text) from public, anon;
grant execute on function public.admin_submit_offline_payment_claim(uuid,bigint,text,text) to authenticated;

create function public.admin_review_offline_payment_claim(
  p_claim_id uuid, p_status text, p_review_note text
) returns public.offline_payment_claims language plpgsql security definer set search_path = '' as $$
declare v_claim public.offline_payment_claims;
begin
  if not private.is_admin(array['finance']::public.admin_role[]) then
    raise exception 'Finance administrator required' using errcode = '42501';
  end if;
  if p_status not in ('verified','rejected') or length(trim(coalesce(p_review_note, ''))) not between 10 and 2000 then
    raise exception 'Choose a review outcome and provide an evidence note' using errcode = '22023';
  end if;
  update public.offline_payment_claims set status = p_status, review_note = trim(p_review_note),
    reviewed_by = auth.uid(), reviewed_at = now()
  where id = p_claim_id and status = 'submitted' returning * into v_claim;
  if not found then raise exception 'Claim is missing or already reviewed' using errcode = 'P0002'; end if;
  return v_claim;
end $$;
revoke all on function public.admin_review_offline_payment_claim(uuid,text,text) from public, anon;
grant execute on function public.admin_review_offline_payment_claim(uuid,text,text) to authenticated;

comment on table public.offline_payment_settings is 'Admin-managed offline instructions; cash stays available independently. QR is generated from UPI details in the admin UI.';
comment on table public.offline_payment_claims is 'Manual evidence review only. Verified here does not mean captured or paid in the payments ledger.';

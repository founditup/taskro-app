-- Finance staff upload an immutable receipt, then explicitly confirm settled funds.
-- The screenshot is private; only the payment row/status is visible to task parties.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('offline-payment-proofs','offline-payment-proofs',false,8388608,
  array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create policy offline_payment_proof_insert on storage.objects
for insert to authenticated
with check (
  bucket_id = 'offline-payment-proofs'
  and private.is_admin(array['finance']::public.admin_role[])
  and name ~ '^[0-9a-fA-F-]{36}/[0-9a-fA-F-]{36}\.(png|jpg|jpeg|webp)$'
);
create policy offline_payment_proof_select on storage.objects
for select to authenticated
using (
  bucket_id = 'offline-payment-proofs'
  and private.is_admin(array['finance']::public.admin_role[])
);

alter table public.offline_payment_claims
  add column proof_storage_path text,
  add column payment_id uuid references public.payments(id);
create unique index offline_payment_claims_proof_path_key
  on public.offline_payment_claims(proof_storage_path) where proof_storage_path is not null;
create unique index offline_payment_claims_payment_id_key
  on public.offline_payment_claims(payment_id) where payment_id is not null;
create unique index payments_manual_upi_reference_key
  on public.payments(provider_reference)
  where provider = 'manual_upi' and provider_reference is not null;
create index offline_payment_claims_task_id_idx on public.offline_payment_claims(task_id);

create function public.admin_record_offline_payment(
  p_task_id uuid,
  p_amount_paise bigint,
  p_payer_reference text,
  p_proof_storage_path text,
  p_note text
) returns public.tasks
language plpgsql security definer set search_path = '' as $$
declare
  v_task public.tasks;
  v_payment_id uuid;
  v_reference text := trim(coalesce(p_payer_reference,''));
  v_path text := trim(coalesce(p_proof_storage_path,''));
  v_note text := trim(coalesce(p_note,''));
begin
  if auth.uid() is null or not private.is_admin(array['finance']::public.admin_role[]) then
    raise exception 'Finance administrator required' using errcode = '42501';
  end if;
  if v_reference !~ '^[A-Za-z0-9/_-]{6,80}$' or length(v_note) not between 10 and 2000 then
    raise exception 'A valid transfer reference and settlement note are required' using errcode = '22023';
  end if;
  if v_path !~* ('^' || p_task_id::text || '/[0-9a-f-]{36}\.(png|jpg|jpeg|webp)$') then
    raise exception 'The receipt path must belong to this task' using errcode = '22023';
  end if;
  if not exists (
    select 1 from storage.objects o
    where o.bucket_id = 'offline-payment-proofs' and o.name = v_path
      and o.owner_id = auth.uid()::text
  ) then
    raise exception 'Upload your receipt screenshot before recording payment' using errcode = '22023';
  end if;
  select * into v_task from public.tasks where id = p_task_id for update;
  if not found or v_task.payment_method <> 'online' or v_task.status <> 'payment_pending' then
    raise exception 'An online task awaiting payment is required' using errcode = '22023';
  end if;
  if p_amount_paise is null or p_amount_paise <> v_task.customer_budget_paise or p_amount_paise <= 0 then
    raise exception 'The settled amount must match this task amount' using errcode = '22023';
  end if;
  if exists (select 1 from public.payments p where p.task_id = p_task_id
      and p.kind = 'task_charge' and p.status = 'captured') then
    raise exception 'This task already has a captured charge' using errcode = '23505';
  end if;
  insert into public.payments (
    task_id,payer_id,kind,provider,provider_reference,idempotency_key,
    status,currency,amount_paise,authorized_paise,captured_paise,
    provider_payload,authorized_at,captured_at
  ) values (
    p_task_id,v_task.customer_id,'task_charge','manual_upi',v_reference,
    'manual_upi:' || p_task_id::text,'captured','INR',p_amount_paise,
    p_amount_paise,p_amount_paise,jsonb_build_object('recorded_by',auth.uid(),
      'method','admin_confirmed_offline_transfer'),now(),now()
  ) returning id into v_payment_id;
  insert into public.offline_payment_claims (
    task_id,amount_paise,payer_reference,proof_note,status,submitted_by,
    reviewed_by,reviewed_at,review_note,proof_storage_path,payment_id
  ) values (
    p_task_id,p_amount_paise,v_reference,v_note,'verified',auth.uid(),
    auth.uid(),now(),v_note,v_path,v_payment_id
  );
  update public.tasks set status = 'requested', version = version + 1
    where id = p_task_id returning * into v_task;
  insert into public.task_events(task_id,actor_id,event_type,from_status,to_status,payload)
  values (p_task_id,auth.uid(),'status_changed','payment_pending','requested',
    jsonb_build_object('payment_id',v_payment_id,'method','admin_confirmed_offline_transfer'));
  return v_task;
end $$;
revoke all on function public.admin_record_offline_payment(uuid,bigint,text,text,text) from public, anon;
grant execute on function public.admin_record_offline_payment(uuid,bigint,text,text,text) to authenticated;

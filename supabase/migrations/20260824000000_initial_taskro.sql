-- Taskro initial schema. PostgreSQL 17 / Supabase.
-- Monetary values are integer paise. Coordinates are WGS84 decimal degrees.

create extension if not exists pgcrypto with schema extensions;
create extension if not exists citext with schema extensions;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create type public.account_status as enum ('pending','active','suspended','blocked','deleted');
create type public.platform_role as enum ('customer','hero','admin');
create type public.admin_role as enum ('super_admin','operations','finance','support','kyc','analytics');
create type public.kyc_status as enum ('not_started','pending','approved','rejected','expired');
create type public.task_status as enum ('draft','payment_pending','requested','finding_hero','assigned','accepted','en_route','arrived','started','in_progress','proof_submitted','awaiting_confirmation','completed','payment_released','rated','cancelled','expired','failed','disputed','refund_pending','refunded');
create type public.booking_mode as enum ('instant','quote');
create type public.task_timing as enum ('asap','scheduled');
create type public.stop_kind as enum ('pickup','waypoint','dropoff','service');
create type public.assignment_status as enum ('offered','accepted','declined','expired','cancelled','completed');
create type public.quote_status as enum ('pending','accepted','rejected','withdrawn','expired');
create type public.payment_status as enum ('created','requires_action','authorized','captured','partially_refunded','refunded','failed','cancelled');
create type public.payment_kind as enum ('task_charge','purchase_authorization','tip','wallet_topup','subscription');
create type public.wallet_owner_type as enum ('user','business');
create type public.wallet_bucket as enum ('cash','promotional','pending','withdrawable');
create type public.ledger_direction as enum ('credit','debit');
create type public.ledger_reason as enum ('payment','refund','task_earning','commission','tip','bonus','incentive','withdrawal','adjustment','promotion','referral','expense','cancellation_fee');
create type public.payout_status as enum ('requested','processing','paid','failed','cancelled');
create type public.message_kind as enum ('text','image','file','location','voice','quick_reply','system');
create type public.proof_kind as enum ('pickup','start','during','completion','delivery','receipt','signature','otp','document','before_photo','after_photo');
create type public.rating_subject as enum ('customer','hero');
create type public.dispute_status as enum ('open','investigating','awaiting_customer','awaiting_hero','resolved','rejected','closed');
create type public.notification_channel as enum ('in_app','push','email','sms','whatsapp');
create type public.notification_status as enum ('queued','sent','delivered','failed','read');
create type public.ticket_status as enum ('open','in_progress','waiting_user','resolved','closed');
create type public.risk_severity as enum ('low','medium','high','critical');
create type public.location_actor as enum ('customer','hero','task');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role public.platform_role not null default 'customer',
  status public.account_status not null default 'pending',
  full_name text not null check (char_length(full_name) between 1 and 120),
  phone text,
  avatar_path text,
  preferred_language text not null default 'en' check (preferred_language ~ '^[a-z]{2}(-[A-Z]{2})?$'),
  timezone text not null default 'Asia/Kolkata',
  emergency_contact jsonb not null default '{}'::jsonb,
  app_metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create unique index profiles_phone_unique on public.profiles(phone) where phone is not null and deleted_at is null;

create table public.admin_memberships (
  user_id uuid not null references public.profiles(id) on delete cascade,
  role public.admin_role not null,
  granted_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  primary key (user_id, role)
);

create table public.hero_profiles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  bio text,
  date_of_birth date,
  kyc_status public.kyc_status not null default 'not_started',
  verification_badge boolean not null default false,
  is_online boolean not null default false,
  service_radius_m integer not null default 10000 check (service_radius_m between 500 and 100000),
  max_task_distance_m integer check (max_task_distance_m between 500 and 250000),
  vehicle jsonb not null default '{}'::jsonb,
  rating_average numeric(3,2) not null default 0 check (rating_average between 0 and 5),
  rating_count integer not null default 0 check (rating_count >= 0),
  completed_tasks integer not null default 0 check (completed_tasks >= 0),
  acceptance_rate numeric(5,2) not null default 0 check (acceptance_rate between 0 and 100),
  completion_rate numeric(5,2) not null default 0 check (completion_rate between 0 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  legal_name text,
  tax_id text,
  billing_email extensions.citext,
  status public.account_status not null default 'pending',
  monthly_spend_limit_paise bigint check (monthly_spend_limit_paise >= 0),
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.business_members (
  business_id uuid not null references public.businesses(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  member_role text not null check (member_role in ('owner','admin','requester','viewer')),
  spend_limit_paise bigint check (spend_limit_paise >= 0),
  created_at timestamptz not null default now(),
  primary key (business_id, user_id)
);

create table public.addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade,
  business_id uuid references public.businesses(id) on delete cascade,
  label text not null,
  contact_name text,
  contact_phone text,
  address_line1 text not null,
  address_line2 text,
  locality text,
  city text not null,
  state text not null,
  postal_code text,
  country_code char(2) not null default 'IN',
  latitude numeric(9,6) not null check (latitude between -90 and 90),
  longitude numeric(9,6) not null check (longitude between -180 and 180),
  instructions text,
  is_favorite boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((user_id is not null)::integer + (business_id is not null)::integer = 1)
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references public.categories(id),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name jsonb not null,
  description jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  requires_kyc boolean not null default true,
  required_proofs public.proof_kind[] not null default '{}',
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.hero_skills (
  hero_id uuid not null references public.hero_profiles(user_id) on delete cascade,
  category_id uuid not null references public.categories(id) on delete cascade,
  approved_at timestamptz,
  approved_by uuid references public.profiles(id),
  primary key (hero_id, category_id)
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  task_number text generated always as ('TK-' || upper(substr(replace(id::text,'-',''),1,12))) stored unique,
  customer_id uuid not null references public.profiles(id),
  business_id uuid references public.businesses(id),
  category_id uuid not null references public.categories(id),
  assigned_hero_id uuid references public.hero_profiles(user_id),
  status public.task_status not null default 'draft',
  booking_mode public.booking_mode not null default 'instant',
  timing public.task_timing not null default 'asap',
  title text not null check (char_length(title) between 3 and 160),
  description text not null check (char_length(description) between 3 and 5000),
  instructions text,
  scheduled_for timestamptz,
  estimated_duration_minutes integer check (estimated_duration_minutes > 0),
  purchase_budget_paise bigint not null default 0 check (purchase_budget_paise >= 0),
  customer_budget_paise bigint check (customer_budget_paise >= 0),
  currency char(3) not null default 'INR',
  is_fragile boolean not null default false,
  is_valuable boolean not null default false,
  recurrence_rule text,
  source_task_id uuid references public.tasks(id),
  idempotency_key text,
  version integer not null default 1,
  expires_at timestamptz,
  accepted_at timestamptz,
  started_at timestamptz,
  completed_at timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((timing = 'asap' and scheduled_for is null) or (timing = 'scheduled' and scheduled_for is not null)),
  unique (customer_id, idempotency_key)
);

create table public.task_stops (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  sequence_no smallint not null check (sequence_no >= 0),
  kind public.stop_kind not null,
  address_snapshot jsonb not null,
  latitude numeric(9,6) not null check (latitude between -90 and 90),
  longitude numeric(9,6) not null check (longitude between -180 and 180),
  contact_name text,
  contact_phone text,
  instructions text,
  arrived_at timestamptz,
  completed_at timestamptz,
  unique (task_id, sequence_no)
);

create table public.task_checklist_items (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  sequence_no smallint not null,
  title text not null,
  is_required boolean not null default true,
  completed_by uuid references public.profiles(id),
  completed_at timestamptz,
  unique (task_id, sequence_no)
);

create table public.task_assignments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  hero_id uuid not null references public.hero_profiles(user_id),
  status public.assignment_status not null default 'offered',
  match_score numeric(8,4),
  offered_at timestamptz not null default now(),
  responded_at timestamptz,
  expires_at timestamptz not null,
  unique (task_id, hero_id, offered_at)
);

create table public.task_quotes (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  hero_id uuid not null references public.hero_profiles(user_id),
  status public.quote_status not null default 'pending',
  amount_paise bigint not null check (amount_paise > 0),
  eta_minutes integer check (eta_minutes > 0),
  duration_minutes integer check (duration_minutes > 0),
  message text,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (task_id, hero_id)
);

create table public.task_events (
  id bigint generated always as identity primary key,
  task_id uuid not null references public.tasks(id) on delete cascade,
  actor_id uuid references public.profiles(id),
  event_type text not null,
  from_status public.task_status,
  to_status public.task_status,
  payload jsonb not null default '{}'::jsonb,
  occurred_at timestamptz not null default now()
);

create table public.pricing_rules (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category_id uuid references public.categories(id),
  city text,
  priority integer not null default 100,
  valid_from timestamptz not null default now(),
  valid_until timestamptz,
  currency char(3) not null default 'INR',
  base_fee_paise bigint not null default 0,
  per_km_paise bigint not null default 0,
  per_minute_paise bigint not null default 0,
  waiting_per_minute_paise bigint not null default 0,
  additional_stop_paise bigint not null default 0,
  minimum_fee_paise bigint not null default 0,
  platform_fee_bps integer not null default 0 check (platform_fee_bps between 0 and 10000),
  hero_commission_bps integer not null default 0 check (hero_commission_bps between 0 and 10000),
  tax_bps integer not null default 0 check (tax_bps between 0 and 10000),
  surge_multiplier numeric(5,2) not null default 1 check (surge_multiplier >= 1),
  cancellation_policy jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  check (valid_until is null or valid_until > valid_from)
);

create table public.price_quotes (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  pricing_rule_id uuid references public.pricing_rules(id),
  version integer not null default 1,
  distance_m integer not null default 0 check (distance_m >= 0),
  duration_minutes integer not null default 0 check (duration_minutes >= 0),
  subtotal_paise bigint not null check (subtotal_paise >= 0),
  purchase_budget_paise bigint not null default 0 check (purchase_budget_paise >= 0),
  discount_paise bigint not null default 0 check (discount_paise >= 0),
  tax_paise bigint not null default 0 check (tax_paise >= 0),
  platform_fee_paise bigint not null default 0 check (platform_fee_paise >= 0),
  hero_earning_paise bigint not null default 0 check (hero_earning_paise >= 0),
  total_paise bigint not null check (total_paise >= 0),
  breakdown jsonb not null default '{}'::jsonb,
  expires_at timestamptz not null,
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  unique (task_id, version)
);

create table public.coupons (
  id uuid primary key default gen_random_uuid(),
  code extensions.citext not null unique,
  discount_type text not null check (discount_type in ('fixed','percent')),
  discount_value integer not null check (discount_value > 0),
  max_discount_paise bigint,
  minimum_order_paise bigint not null default 0,
  first_task_only boolean not null default false,
  category_id uuid references public.categories(id),
  city text,
  valid_from timestamptz not null,
  valid_until timestamptz not null,
  max_redemptions integer,
  max_per_user integer not null default 1,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  check (valid_until > valid_from)
);

create table public.coupon_redemptions (
  id uuid primary key default gen_random_uuid(),
  coupon_id uuid not null references public.coupons(id),
  user_id uuid not null references public.profiles(id),
  task_id uuid not null references public.tasks(id),
  discount_paise bigint not null check (discount_paise > 0),
  created_at timestamptz not null default now(),
  unique (coupon_id, task_id)
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid references public.tasks(id),
  payer_id uuid not null references public.profiles(id),
  kind public.payment_kind not null,
  provider text not null,
  provider_reference text,
  idempotency_key text not null,
  status public.payment_status not null default 'created',
  currency char(3) not null default 'INR',
  amount_paise bigint not null check (amount_paise > 0),
  authorized_paise bigint not null default 0 check (authorized_paise >= 0),
  captured_paise bigint not null default 0 check (captured_paise >= 0),
  refunded_paise bigint not null default 0 check (refunded_paise >= 0),
  provider_payload jsonb not null default '{}'::jsonb,
  authorized_at timestamptz,
  captured_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider, idempotency_key),
  check (captured_paise <= authorized_paise and refunded_paise <= captured_paise)
);

create table public.refunds (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references public.payments(id),
  amount_paise bigint not null check (amount_paise > 0),
  reason text not null,
  provider_reference text,
  status public.payment_status not null default 'created',
  requested_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  processed_at timestamptz
);

create table public.task_expenses (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  hero_id uuid not null references public.hero_profiles(user_id),
  description text not null,
  amount_paise bigint not null check (amount_paise > 0),
  receipt_path text,
  status text not null default 'submitted' check (status in ('submitted','approved','rejected','reimbursed')),
  reviewed_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

create table public.wallets (
  id uuid primary key default gen_random_uuid(),
  owner_type public.wallet_owner_type not null,
  user_id uuid references public.profiles(id),
  business_id uuid references public.businesses(id),
  currency char(3) not null default 'INR',
  created_at timestamptz not null default now(),
  check ((user_id is not null)::integer + (business_id is not null)::integer = 1),
  unique nulls not distinct (user_id, business_id, currency)
);

create table public.wallet_ledger (
  id bigint generated always as identity primary key,
  wallet_id uuid not null references public.wallets(id),
  bucket public.wallet_bucket not null,
  direction public.ledger_direction not null,
  reason public.ledger_reason not null,
  amount_paise bigint not null check (amount_paise > 0),
  task_id uuid references public.tasks(id),
  payment_id uuid references public.payments(id),
  reference_type text,
  reference_id uuid,
  idempotency_key text not null unique,
  description text,
  available_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create view public.wallet_balances with (security_invoker = true) as
select wallet_id, bucket, sum(case when direction='credit' then amount_paise else -amount_paise end)::bigint as balance_paise
from public.wallet_ledger group by wallet_id, bucket;

create table public.payouts (
  id uuid primary key default gen_random_uuid(),
  hero_id uuid not null references public.hero_profiles(user_id),
  wallet_id uuid not null references public.wallets(id),
  amount_paise bigint not null check (amount_paise > 0),
  status public.payout_status not null default 'requested',
  destination_snapshot jsonb not null,
  provider_reference text,
  idempotency_key text not null unique,
  requested_at timestamptz not null default now(),
  processed_at timestamptz
);

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null unique references public.tasks(id) on delete cascade,
  created_at timestamptz not null default now(),
  closed_at timestamptz
);

create table public.conversation_participants (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  last_read_at timestamptz,
  primary key (conversation_id, user_id)
);

create table public.messages (
  id bigint generated always as identity primary key,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid references public.profiles(id),
  kind public.message_kind not null,
  body text,
  attachment_path text,
  location jsonb,
  client_message_id uuid not null,
  moderation jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (conversation_id, client_message_id),
  check (body is not null or attachment_path is not null or location is not null or kind = 'system')
);

create table public.task_proofs (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  submitted_by uuid not null references public.profiles(id),
  kind public.proof_kind not null,
  storage_path text,
  note text,
  latitude numeric(9,6),
  longitude numeric(9,6),
  captured_at timestamptz not null,
  metadata jsonb not null default '{}'::jsonb,
  verified_at timestamptz,
  verified_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  check (storage_path is not null or note is not null or kind = 'otp')
);

create table public.ratings (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id),
  author_id uuid not null references public.profiles(id),
  subject_id uuid not null references public.profiles(id),
  subject_type public.rating_subject not null,
  overall smallint not null check (overall between 1 and 5),
  punctuality smallint check (punctuality between 1 and 5),
  communication smallint check (communication between 1 and 5),
  quality smallint check (quality between 1 and 5),
  professionalism smallint check (professionalism between 1 and 5),
  review text,
  created_at timestamptz not null default now(),
  unique (task_id, author_id, subject_id),
  check (author_id <> subject_id)
);

create table public.disputes (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id),
  opened_by uuid not null references public.profiles(id),
  assigned_admin_id uuid references public.profiles(id),
  status public.dispute_status not null default 'open',
  reason_code text not null,
  description text not null,
  resolution text,
  resolution_amount_paise bigint check (resolution_amount_paise >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  resolved_at timestamptz
);

create table public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles(id),
  task_id uuid references public.tasks(id),
  assigned_admin_id uuid references public.profiles(id),
  category text not null,
  subject text not null,
  description text not null,
  status public.ticket_status not null default 'open',
  priority smallint not null default 2 check (priority between 1 and 4),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  resolved_at timestamptz
);

create table public.notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  channel public.notification_channel not null,
  template_key text not null,
  title text,
  body text,
  data jsonb not null default '{}'::jsonb,
  status public.notification_status not null default 'queued',
  deduplication_key text,
  scheduled_at timestamptz not null default now(),
  sent_at timestamptz,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index notifications_dedupe on public.notifications(user_id, channel, deduplication_key) where deduplication_key is not null;

create table public.hero_locations (
  id bigint generated always as identity primary key,
  hero_id uuid not null references public.hero_profiles(user_id) on delete cascade,
  task_id uuid references public.tasks(id) on delete set null,
  latitude numeric(9,6) not null check (latitude between -90 and 90),
  longitude numeric(9,6) not null check (longitude between -180 and 180),
  accuracy_m numeric(8,2) check (accuracy_m >= 0),
  heading numeric(6,2),
  speed_mps numeric(8,2),
  recorded_at timestamptz not null,
  received_at timestamptz not null default now()
);

create table public.risk_flags (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id),
  task_id uuid references public.tasks(id),
  severity public.risk_severity not null,
  rule_code text not null,
  details jsonb not null default '{}'::jsonb,
  resolved_at timestamptz,
  resolved_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  check (user_id is not null or task_id is not null)
);

create table public.safety_incidents (
  id uuid primary key default gen_random_uuid(),
  task_id uuid references public.tasks(id),
  reported_by uuid not null references public.profiles(id),
  incident_type text not null,
  description text,
  latitude numeric(9,6),
  longitude numeric(9,6),
  status text not null default 'open' check (status in ('open','acknowledged','resolved','closed')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

-- Hot-path and foreign-key indexes.
create index tasks_customer_status_created_idx on public.tasks(customer_id, status, created_at desc);
create index tasks_hero_status_idx on public.tasks(assigned_hero_id, status) where assigned_hero_id is not null;
create index tasks_marketplace_idx on public.tasks(status, category_id, scheduled_for) where status in ('requested','finding_hero');
create index tasks_business_idx on public.tasks(business_id, created_at desc) where business_id is not null;
create index task_stops_task_idx on public.task_stops(task_id, sequence_no);
create index task_assignments_hero_idx on public.task_assignments(hero_id, status, expires_at);
create index task_quotes_task_idx on public.task_quotes(task_id, status, amount_paise);
create index task_events_task_time_idx on public.task_events(task_id, occurred_at);
create index price_quotes_task_idx on public.price_quotes(task_id, created_at desc);
create index payments_task_idx on public.payments(task_id, created_at desc) where task_id is not null;
create index payments_payer_idx on public.payments(payer_id, created_at desc);
create index refunds_payment_idx on public.refunds(payment_id);
create index wallet_ledger_wallet_time_idx on public.wallet_ledger(wallet_id, created_at desc);
create index messages_conversation_time_idx on public.messages(conversation_id, created_at);
create index proofs_task_idx on public.task_proofs(task_id, created_at);
create index ratings_subject_idx on public.ratings(subject_id, created_at desc);
create index disputes_task_idx on public.disputes(task_id, status);
create index tickets_requester_idx on public.support_tickets(requester_id, created_at desc);
create index notifications_user_unread_idx on public.notifications(user_id, created_at desc) where read_at is null;
create index hero_locations_hero_time_idx on public.hero_locations(hero_id, recorded_at desc);
create index hero_locations_task_time_idx on public.hero_locations(task_id, recorded_at desc) where task_id is not null;
create index risk_flags_user_open_idx on public.risk_flags(user_id, severity) where resolved_at is null;

-- Shared trigger helpers.
create function private.set_updated_at() returns trigger language plpgsql security invoker set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;

do $$ declare t text; begin
  foreach t in array array['profiles','hero_profiles','businesses','addresses','categories','tasks','task_quotes','payments','disputes','support_tickets'] loop
    execute format('create trigger set_updated_at before update on public.%I for each row execute function private.set_updated_at()', t);
  end loop;
end $$;

create function private.is_admin(required_roles public.admin_role[] default null) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.admin_memberships am
    join public.profiles p on p.id = am.user_id
    where am.user_id = (select auth.uid()) and p.status = 'active'
      and (required_roles is null or am.role = any(required_roles) or am.role = 'super_admin')
  )
$$;
revoke all on function private.is_admin(public.admin_role[]) from public;
grant execute on function private.is_admin(public.admin_role[]) to authenticated;

create function private.is_task_party(target_task_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.tasks t where t.id=target_task_id and ((select auth.uid())=t.customer_id or (select auth.uid())=t.assigned_hero_id))
$$;
revoke all on function private.is_task_party(uuid) from public;
grant execute on function private.is_task_party(uuid) to authenticated;

create function private.is_conversation_participant(target_conversation_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.conversation_participants cp where cp.conversation_id=target_conversation_id and cp.user_id=(select auth.uid()))
$$;
revoke all on function private.is_conversation_participant(uuid) from public;
grant execute on function private.is_conversation_participant(uuid) to authenticated;

create function private.is_business_member(target_business_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.business_members bm where bm.business_id=target_business_id and bm.user_id=(select auth.uid()))
$$;
revoke all on function private.is_business_member(uuid) from public;
grant execute on function private.is_business_member(uuid) to authenticated;

-- Explicit state graph: application clients cannot update tasks directly.
create table private.task_status_transitions (
  from_status public.task_status not null,
  to_status public.task_status not null,
  actor text not null check (actor in ('customer','hero','admin','system')),
  primary key (from_status,to_status,actor)
);
insert into private.task_status_transitions values
('draft','payment_pending','customer'),('draft','cancelled','customer'),
('payment_pending','requested','system'),('payment_pending','cancelled','customer'),('payment_pending','failed','system'),
('requested','finding_hero','system'),('requested','cancelled','customer'),('requested','expired','system'),
('finding_hero','assigned','system'),('finding_hero','assigned','admin'),('finding_hero','cancelled','customer'),('finding_hero','expired','system'),
('assigned','accepted','hero'),('assigned','finding_hero','system'),('assigned','cancelled','customer'),('assigned','cancelled','admin'),
('accepted','en_route','hero'),('accepted','cancelled','customer'),('accepted','cancelled','admin'),
('en_route','arrived','hero'),('en_route','cancelled','admin'),
('arrived','started','hero'),('arrived','cancelled','admin'),
('started','in_progress','hero'),('in_progress','proof_submitted','hero'),('in_progress','failed','admin'),
('proof_submitted','awaiting_confirmation','system'),('proof_submitted','in_progress','customer'),
('awaiting_confirmation','completed','customer'),('awaiting_confirmation','completed','system'),('awaiting_confirmation','disputed','customer'),
('completed','payment_released','system'),('completed','disputed','customer'),
('payment_released','rated','customer'),('payment_released','disputed','customer'),
('disputed','completed','admin'),('disputed','refund_pending','admin'),
('refund_pending','refunded','system'),('cancelled','refund_pending','system');

create function public.transition_task_status(p_task_id uuid, p_to public.task_status, p_expected_version integer, p_payload jsonb default '{}'::jsonb)
returns public.tasks language plpgsql security definer set search_path = '' as $$
declare v_task public.tasks; v_actor text; v_from public.task_status;
begin
  if (select auth.uid()) is null then raise exception 'authentication required' using errcode='28000'; end if;
  select * into v_task from public.tasks where id=p_task_id for update;
  if not found then raise exception 'task not found' using errcode='P0002'; end if;
  if v_task.version <> p_expected_version then raise exception 'task version conflict' using errcode='40001'; end if;
  v_actor := case when private.is_admin(null) then 'admin' when (select auth.uid())=v_task.customer_id then 'customer' when (select auth.uid())=v_task.assigned_hero_id then 'hero' else null end;
  if v_actor is null then raise exception 'not a task participant' using errcode='42501'; end if;
  if not exists(select 1 from private.task_status_transitions where from_status=v_task.status and to_status=p_to and actor=v_actor) then
    raise exception 'transition % -> % not permitted for %',v_task.status,p_to,v_actor using errcode='22023';
  end if;
  v_from := v_task.status;
  update public.tasks set status=p_to, version=version+1,
    accepted_at=case when p_to='accepted' then now() else accepted_at end,
    started_at=case when p_to in ('started','in_progress') and started_at is null then now() else started_at end,
    completed_at=case when p_to='completed' then now() else completed_at end,
    cancelled_at=case when p_to='cancelled' then now() else cancelled_at end
  where id=p_task_id returning * into v_task;
  insert into public.task_events(task_id,actor_id,event_type,from_status,to_status,payload)
  values(p_task_id,(select auth.uid()),'status_changed',v_from,p_to,coalesce(p_payload,'{}'));
  return v_task;
end $$;
revoke all on function public.transition_task_status(uuid,public.task_status,integer,jsonb) from public;
grant execute on function public.transition_task_status(uuid,public.task_status,integer,jsonb) to authenticated;

-- RLS and least-privilege grants. No anon access to marketplace data.
do $$ declare t text; begin
  foreach t in array array['profiles','admin_memberships','hero_profiles','businesses','business_members','addresses','categories','hero_skills','tasks','task_stops','task_checklist_items','task_assignments','task_quotes','task_events','pricing_rules','price_quotes','coupons','coupon_redemptions','payments','refunds','task_expenses','wallets','wallet_ledger','payouts','conversations','conversation_participants','messages','task_proofs','ratings','disputes','support_tickets','notifications','hero_locations','risk_flags','safety_incidents'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on table public.%I from anon, authenticated',t);
  end loop;
end $$;
revoke all on table public.wallet_balances from anon, authenticated;

grant select on public.profiles to authenticated;
grant update(full_name,phone,avatar_path,preferred_language,timezone,emergency_contact) on public.profiles to authenticated;
grant select on public.admin_memberships,public.categories,public.pricing_rules,public.coupons to authenticated;
grant select,insert on public.hero_profiles to authenticated;
grant update(bio,is_online,service_radius_m,max_task_distance_m,vehicle) on public.hero_profiles to authenticated;
grant select,insert,update on public.hero_skills,public.addresses to authenticated;
grant select,insert on public.businesses,public.business_members to authenticated;
grant select,insert on public.tasks,public.task_stops,public.task_checklist_items to authenticated;
grant select on public.task_assignments to authenticated;
grant update(status,responded_at) on public.task_assignments to authenticated;
grant select,insert on public.task_quotes to authenticated;
grant update(status,amount_paise,eta_minutes,duration_minutes,message,expires_at) on public.task_quotes to authenticated;
grant select on public.task_events,public.price_quotes,public.payments,public.refunds,public.wallets,public.wallet_ledger,public.payouts,public.conversations,public.conversation_participants,public.wallet_balances to authenticated;
grant select,insert on public.coupon_redemptions,public.task_expenses,public.messages,public.task_proofs,public.ratings,public.disputes,public.support_tickets,public.hero_locations,public.safety_incidents to authenticated;
grant select on public.notifications to authenticated;
grant update(read_at) on public.notifications to authenticated;

create policy profiles_select on public.profiles for select to authenticated using (id=(select auth.uid()) or private.is_admin(null) or (role='hero' and status='active'));
create policy profiles_update on public.profiles for update to authenticated using (id=(select auth.uid())) with check (id=(select auth.uid()));
create policy admin_memberships_select on public.admin_memberships for select to authenticated using (user_id=(select auth.uid()) or private.is_admin(null));
create policy hero_profiles_select on public.hero_profiles for select to authenticated using (user_id=(select auth.uid()) or private.is_admin(null) or exists(select 1 from public.profiles p where p.id=user_id and p.status='active'));
create policy hero_profiles_insert on public.hero_profiles for insert to authenticated with check (user_id=(select auth.uid()) and kyc_status='not_started' and not verification_badge and rating_average=0 and rating_count=0 and completed_tasks=0 and acceptance_rate=0 and completion_rate=0 and exists(select 1 from public.profiles p where p.id=user_id and p.role='hero'));
create policy hero_profiles_update on public.hero_profiles for update to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));
create policy categories_select on public.categories for select to authenticated using (is_active or private.is_admin(null));
create policy pricing_select on public.pricing_rules for select to authenticated using (is_active or private.is_admin(array['finance','operations']::public.admin_role[]));
create policy coupons_select on public.coupons for select to authenticated using (is_active and now() between valid_from and valid_until or private.is_admin(array['finance','operations']::public.admin_role[]));
create policy business_select on public.businesses for select to authenticated using (private.is_business_member(id) or private.is_admin(null));
create policy business_insert on public.businesses for insert to authenticated with check (created_by=(select auth.uid()));
create policy business_members_select on public.business_members for select to authenticated using (private.is_business_member(business_id) or private.is_admin(null));
create policy business_members_insert on public.business_members for insert to authenticated with check (user_id=(select auth.uid()) or private.is_admin(array['operations']::public.admin_role[]));
create policy addresses_all_select on public.addresses for select to authenticated using (user_id=(select auth.uid()) or (business_id is not null and private.is_business_member(business_id)) or private.is_admin(null));
create policy addresses_insert on public.addresses for insert to authenticated with check (user_id=(select auth.uid()) or (business_id is not null and private.is_business_member(business_id)));
create policy addresses_update on public.addresses for update to authenticated using (user_id=(select auth.uid()) or (business_id is not null and private.is_business_member(business_id))) with check (user_id=(select auth.uid()) or (business_id is not null and private.is_business_member(business_id)));
create policy hero_skills_select on public.hero_skills for select to authenticated using (hero_id=(select auth.uid()) or private.is_admin(null));
create policy hero_skills_insert on public.hero_skills for insert to authenticated with check (hero_id=(select auth.uid()) and approved_at is null and approved_by is null);
create policy hero_skills_update on public.hero_skills for update to authenticated using (hero_id=(select auth.uid())) with check (hero_id=(select auth.uid()) and approved_at is null and approved_by is null);

create policy tasks_select on public.tasks for select to authenticated using (customer_id=(select auth.uid()) or assigned_hero_id=(select auth.uid()) or private.is_admin(null) or (status in ('requested','finding_hero') and exists(select 1 from public.hero_profiles h where h.user_id=(select auth.uid()) and h.is_online and h.kyc_status='approved')) or (business_id is not null and private.is_business_member(business_id)));
create policy tasks_insert on public.tasks for insert to authenticated with check (customer_id=(select auth.uid()) and status='draft' and assigned_hero_id is null and (business_id is null or private.is_business_member(business_id)));
create policy task_stops_select on public.task_stops for select to authenticated using (private.is_task_party(task_id) or private.is_admin(null));
create policy task_stops_insert on public.task_stops for insert to authenticated with check (exists(select 1 from public.tasks t where t.id=task_id and t.customer_id=(select auth.uid()) and t.status='draft'));
create policy checklist_select on public.task_checklist_items for select to authenticated using (private.is_task_party(task_id) or private.is_admin(null));
create policy checklist_insert on public.task_checklist_items for insert to authenticated with check (exists(select 1 from public.tasks t where t.id=task_id and t.customer_id=(select auth.uid()) and t.status='draft'));
create policy assignments_select on public.task_assignments for select to authenticated using (hero_id=(select auth.uid()) or private.is_task_party(task_id) or private.is_admin(null));
create policy assignments_update on public.task_assignments for update to authenticated using (hero_id=(select auth.uid()) and status='offered') with check (hero_id=(select auth.uid()) and status in ('accepted','declined'));
create policy quotes_select on public.task_quotes for select to authenticated using (hero_id=(select auth.uid()) or exists(select 1 from public.tasks t where t.id=task_id and t.customer_id=(select auth.uid())) or private.is_admin(null));
create policy quotes_insert on public.task_quotes for insert to authenticated with check (hero_id=(select auth.uid()) and status='pending' and exists(select 1 from public.tasks t where t.id=task_id and t.booking_mode='quote' and t.status in ('requested','finding_hero')));
create policy quotes_update on public.task_quotes for update to authenticated using (hero_id=(select auth.uid()) and status='pending') with check (hero_id=(select auth.uid()) and status in ('pending','withdrawn'));
create policy task_events_select on public.task_events for select to authenticated using (private.is_task_party(task_id) or private.is_admin(null));
create policy price_quotes_select on public.price_quotes for select to authenticated using (private.is_task_party(task_id) or private.is_admin(array['finance','operations']::public.admin_role[]));
create policy redemptions_select on public.coupon_redemptions for select to authenticated using (user_id=(select auth.uid()) or private.is_admin(array['finance']::public.admin_role[]));
create policy redemptions_insert on public.coupon_redemptions for insert to authenticated with check (user_id=(select auth.uid()) and exists(select 1 from public.tasks t where t.id=task_id and t.customer_id=(select auth.uid())));
create policy payments_select on public.payments for select to authenticated using (payer_id=(select auth.uid()) or (task_id is not null and private.is_task_party(task_id)) or private.is_admin(array['finance','support']::public.admin_role[]));
create policy refunds_select on public.refunds for select to authenticated using (exists(select 1 from public.payments p where p.id=payment_id and (p.payer_id=(select auth.uid()) or private.is_task_party(p.task_id))) or private.is_admin(array['finance','support']::public.admin_role[]));
create policy expenses_select on public.task_expenses for select to authenticated using (private.is_task_party(task_id) or private.is_admin(array['finance','operations']::public.admin_role[]));
create policy expenses_insert on public.task_expenses for insert to authenticated with check (hero_id=(select auth.uid()) and exists(select 1 from public.tasks t where t.id=task_id and t.assigned_hero_id=(select auth.uid()) and t.status in ('started','in_progress')));
create policy wallets_select on public.wallets for select to authenticated using (user_id=(select auth.uid()) or (business_id is not null and private.is_business_member(business_id)) or private.is_admin(array['finance']::public.admin_role[]));
create policy ledger_select on public.wallet_ledger for select to authenticated using (exists(select 1 from public.wallets w where w.id=wallet_id and (w.user_id=(select auth.uid()) or (w.business_id is not null and private.is_business_member(w.business_id)))) or private.is_admin(array['finance']::public.admin_role[]));
create policy payouts_select on public.payouts for select to authenticated using (hero_id=(select auth.uid()) or private.is_admin(array['finance']::public.admin_role[]));
create policy conversations_select on public.conversations for select to authenticated using (private.is_conversation_participant(id) or private.is_admin(array['support','operations']::public.admin_role[]));
create policy participants_select on public.conversation_participants for select to authenticated using (private.is_conversation_participant(conversation_id) or private.is_admin(array['support','operations']::public.admin_role[]));
create policy messages_select on public.messages for select to authenticated using (private.is_conversation_participant(conversation_id) or private.is_admin(array['support','operations']::public.admin_role[]));
create policy messages_insert on public.messages for insert to authenticated with check (sender_id=(select auth.uid()) and private.is_conversation_participant(conversation_id));
create policy proofs_select on public.task_proofs for select to authenticated using (private.is_task_party(task_id) or private.is_admin(array['support','operations']::public.admin_role[]));
create policy proofs_insert on public.task_proofs for insert to authenticated with check (submitted_by=(select auth.uid()) and private.is_task_party(task_id));
create policy ratings_select on public.ratings for select to authenticated using (subject_id=(select auth.uid()) or author_id=(select auth.uid()) or private.is_admin(null) or exists(select 1 from public.profiles p where p.id=subject_id and p.role='hero' and p.status='active'));
create policy ratings_insert on public.ratings for insert to authenticated with check (author_id=(select auth.uid()) and private.is_task_party(task_id) and exists(select 1 from public.tasks t where t.id=task_id and t.status in ('completed','payment_released','rated')));
create policy disputes_select on public.disputes for select to authenticated using (opened_by=(select auth.uid()) or private.is_task_party(task_id) or private.is_admin(array['support','operations','finance']::public.admin_role[]));
create policy disputes_insert on public.disputes for insert to authenticated with check (opened_by=(select auth.uid()) and private.is_task_party(task_id) and status='open');
create policy tickets_select on public.support_tickets for select to authenticated using (requester_id=(select auth.uid()) or private.is_admin(array['support','operations']::public.admin_role[]));
create policy tickets_insert on public.support_tickets for insert to authenticated with check (requester_id=(select auth.uid()) and status='open');
create policy notifications_select on public.notifications for select to authenticated using (user_id=(select auth.uid()) or private.is_admin(null));
create policy notifications_update on public.notifications for update to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));
create policy locations_select on public.hero_locations for select to authenticated using (hero_id=(select auth.uid()) or (task_id is not null and private.is_task_party(task_id)) or private.is_admin(array['operations','support']::public.admin_role[]));
create policy locations_insert on public.hero_locations for insert to authenticated with check (hero_id=(select auth.uid()) and (task_id is null or exists(select 1 from public.tasks t where t.id=task_id and t.assigned_hero_id=(select auth.uid()) and t.status in ('assigned','accepted','en_route','arrived','started','in_progress','proof_submitted'))));
create policy safety_select on public.safety_incidents for select to authenticated using (reported_by=(select auth.uid()) or (task_id is not null and private.is_task_party(task_id)) or private.is_admin(array['support','operations']::public.admin_role[]));
create policy safety_insert on public.safety_incidents for insert to authenticated with check (reported_by=(select auth.uid()) and (task_id is null or private.is_task_party(task_id)));

-- Sensitive/admin-only tables remain service-role only through grants + RLS.
-- risk_flags has no client grant/policy. Admin backend uses service_role.

-- Storage buckets and path policies: first folder is auth.uid(); task files require task participation.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
('avatars','avatars',true,5242880,array['image/jpeg','image/png','image/webp']),
('task-attachments','task-attachments',false,26214400,array['image/jpeg','image/png','image/webp','application/pdf','audio/mpeg','audio/mp4']),
('proofs','proofs',false,26214400,array['image/jpeg','image/png','image/webp','application/pdf','video/mp4']),
('kyc','kyc',false,10485760,array['image/jpeg','image/png','application/pdf'])
on conflict (id) do update set file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;

create policy storage_avatar_insert on storage.objects for insert to authenticated with check (bucket_id='avatars' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy storage_avatar_update on storage.objects for update to authenticated using (bucket_id='avatars' and owner_id=(select auth.uid())::text) with check (bucket_id='avatars' and owner_id=(select auth.uid())::text);
create policy storage_avatar_delete on storage.objects for delete to authenticated using (bucket_id='avatars' and owner_id=(select auth.uid())::text);
create policy storage_private_insert on storage.objects for insert to authenticated with check (bucket_id in ('task-attachments','proofs') and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy storage_private_select on storage.objects for select to authenticated using (bucket_id in ('task-attachments','proofs') and ((storage.foldername(name))[1]=(select auth.uid())::text or ((storage.foldername(name))[2] is not null and private.is_task_party(((storage.foldername(name))[2])::uuid))));
create policy storage_private_update on storage.objects for update to authenticated using (bucket_id in ('task-attachments','proofs') and owner_id=(select auth.uid())::text) with check (bucket_id in ('task-attachments','proofs') and owner_id=(select auth.uid())::text);
create policy storage_private_delete on storage.objects for delete to authenticated using (bucket_id in ('task-attachments','proofs') and owner_id=(select auth.uid())::text);
create policy storage_kyc_insert on storage.objects for insert to authenticated with check (bucket_id='kyc' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy storage_kyc_select on storage.objects for select to authenticated using (bucket_id='kyc' and ((storage.foldername(name))[1]=(select auth.uid())::text or private.is_admin(array['kyc']::public.admin_role[])));

-- Realtime only for chat and task events; RLS still controls reads.
alter publication supabase_realtime add table public.messages, public.task_events, public.notifications;

comment on table public.wallet_ledger is 'Immutable double-entry-style event ledger; balances are derived, never edited.';
comment on function public.transition_task_status is 'Optimistically locked, actor-authorized task transition API.';

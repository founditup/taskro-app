-- Taskro correction workflows: provider approvals, catalog moderation, AI briefs, and cash reconciliation.

create type public.review_status as enum ('draft','submitted','under_review','approved','rejected','suspended');
create type public.catalog_status as enum ('draft','submitted','approved','rejected','archived');
create type public.payment_method_kind as enum ('online','cash');
create type public.cash_reconciliation_status as enum ('not_applicable','expected','collected','reconciled','disputed');

create table public.service_provider_profiles (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  category_id uuid not null references public.categories(id),
  business_name text not null check (char_length(business_name) between 3 and 160),
  short_description text not null check (char_length(short_description) between 20 and 500),
  details jsonb not null default '{}'::jsonb,
  service_areas text[] not null default '{}',
  languages text[] not null default array['en']::text[],
  starting_price_paise bigint check (starting_price_paise >= 0),
  review_status public.review_status not null default 'draft',
  submitted_at timestamptz,
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles(id),
  review_notes text,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.provider_catalog_items (
  id uuid primary key default gen_random_uuid(),
  provider_profile_id uuid not null references public.service_provider_profiles(id) on delete cascade,
  title text not null check (char_length(title) between 3 and 160),
  description text not null check (char_length(description) between 10 and 2000),
  price_paise bigint not null check (price_paise >= 0),
  image_paths text[] not null default '{}',
  attributes jsonb not null default '{}'::jsonb,
  review_status public.catalog_status not null default 'draft',
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.tasks
  add column ai_brief jsonb not null default '{}'::jsonb,
  add column input_language text not null default 'en',
  add column payment_method public.payment_method_kind not null default 'online',
  add column cash_reconciliation_status public.cash_reconciliation_status not null default 'not_applicable',
  add column cash_collected_paise bigint not null default 0 check (cash_collected_paise >= 0),
  add constraint tasks_cash_state check (
    (payment_method = 'online' and cash_reconciliation_status = 'not_applicable' and cash_collected_paise = 0)
    or payment_method = 'cash'
  );

alter table public.task_checklist_items
  add column proof_required boolean not null default true,
  add column proof_kind public.proof_kind,
  add column proof_id uuid references public.task_proofs(id);

create index provider_profiles_review_idx on public.service_provider_profiles(review_status, submitted_at);
create index provider_catalog_review_idx on public.provider_catalog_items(review_status, created_at);
create index tasks_cash_reconciliation_idx on public.tasks(cash_reconciliation_status) where payment_method = 'cash';

alter table public.service_provider_profiles enable row level security;
alter table public.provider_catalog_items enable row level security;

grant select,insert,update on public.service_provider_profiles, public.provider_catalog_items to authenticated;

create policy provider_profiles_select on public.service_provider_profiles for select to authenticated
using (owner_id = (select auth.uid()) or review_status = 'approved' or private.is_admin(array['operations','support']::public.admin_role[]));
create policy provider_profiles_insert on public.service_provider_profiles for insert to authenticated
with check (owner_id = (select auth.uid()) and review_status in ('draft','submitted'));
create policy provider_profiles_owner_update on public.service_provider_profiles for update to authenticated
using (owner_id = (select auth.uid()) and review_status in ('draft','rejected'))
with check (owner_id = (select auth.uid()) and review_status in ('draft','submitted'));
create policy provider_profiles_admin_update on public.service_provider_profiles for update to authenticated
using (private.is_admin(array['operations']::public.admin_role[]))
with check (private.is_admin(array['operations']::public.admin_role[]));

create policy provider_catalog_select on public.provider_catalog_items for select to authenticated
using (review_status = 'approved' or exists (
  select 1 from public.service_provider_profiles p where p.id = provider_profile_id
  and (p.owner_id = (select auth.uid()) or private.is_admin(array['operations','support']::public.admin_role[]))
));
create policy provider_catalog_owner_write on public.provider_catalog_items for all to authenticated
using (exists (select 1 from public.service_provider_profiles p where p.id = provider_profile_id and p.owner_id = (select auth.uid())) and review_status in ('draft','rejected'))
with check (exists (select 1 from public.service_provider_profiles p where p.id = provider_profile_id and p.owner_id = (select auth.uid())) and review_status in ('draft','submitted'));
create policy provider_catalog_admin_update on public.provider_catalog_items for update to authenticated
using (private.is_admin(array['operations']::public.admin_role[]))
with check (private.is_admin(array['operations']::public.admin_role[]));

comment on column public.tasks.ai_brief is 'Structured AI requirements summary, detected constraints, and client-approved verification checklist.';
comment on column public.tasks.cash_reconciliation_status is 'Cash lifecycle: expected at booking, collected by TaskHero, reconciled against wallet, or disputed.';

-- Customer and TaskHero home campaigns. Browser clients never receive a service key.
create table public.home_content (
  id uuid primary key default gen_random_uuid(),
  audience text not null check (audience in ('customer', 'hero')),
  kind text not null check (kind in ('hero', 'promotion')),
  headline text not null check (char_length(headline) between 2 and 100),
  subtitle text not null default '' check (char_length(subtitle) <= 240),
  body jsonb not null default '{"type":"doc","content":[{"type":"paragraph"}]}'::jsonb
    check (jsonb_typeof(body) = 'object' and body->>'type' = 'doc' and octet_length(body::text) <= 20000),
  image_path text check (image_path is null or image_path ~ '^cms/[a-z0-9/_-]+\.(png|jpe?g|webp|avif)$'),
  background_hex text not null default '#103e2b' check (background_hex ~ '^#[0-9A-Fa-f]{6}$'),
  cta_label text not null default '' check (char_length(cta_label) <= 40),
  cta_target text check (cta_target is null or cta_target in ('book', 'services', 'tasks', 'hero_nearby', 'hero_kyc')),
  sort_order integer not null default 100,
  is_published boolean not null default false,
  starts_at timestamptz,
  ends_at timestamptz,
  created_by uuid not null default auth.uid() references public.profiles(id),
  updated_by uuid not null default auth.uid() references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at is null or starts_at is null or ends_at > starts_at)
);

create unique index home_content_one_hero_per_audience
  on public.home_content(audience) where kind = 'hero';
create index home_content_live_idx
  on public.home_content(audience, kind, sort_order, created_at desc) where is_published;
create trigger home_content_updated_at before update on public.home_content
  for each row execute function private.set_updated_at();

alter table public.home_content enable row level security;
revoke all on public.home_content from anon, authenticated;
grant select on public.home_content to anon, authenticated;
grant insert on public.home_content to authenticated;
grant update(headline,subtitle,body,image_path,background_hex,cta_label,cta_target,
  sort_order,is_published,starts_at,ends_at,updated_by) on public.home_content to authenticated;
grant delete on public.home_content to authenticated;

create policy home_content_published_read on public.home_content for select to anon, authenticated
  using (is_published and (starts_at is null or starts_at <= now())
    and (ends_at is null or ends_at > now()));
create policy home_content_admin_read on public.home_content for select to authenticated
  using ((select private.is_admin(array['operations']::public.admin_role[])));
create policy home_content_admin_insert on public.home_content for insert to authenticated
  with check ((select private.is_admin(array['operations']::public.admin_role[]))
    and created_by = (select auth.uid()) and updated_by = (select auth.uid()));
create policy home_content_admin_update on public.home_content for update to authenticated
  using ((select private.is_admin(array['operations']::public.admin_role[])))
  with check ((select private.is_admin(array['operations']::public.admin_role[]))
    and updated_by = (select auth.uid()));
create policy home_content_admin_delete on public.home_content for delete to authenticated
  using ((select private.is_admin(array['operations']::public.admin_role[])));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('campaigns', 'campaigns', true, 5242880,
  array['image/png','image/jpeg','image/webp','image/avif'])
on conflict (id) do update set public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy campaigns_admin_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'campaigns' and (storage.foldername(name))[1] = 'cms'
    and (select private.is_admin(array['operations']::public.admin_role[])));
create policy campaigns_admin_select on storage.objects for select to authenticated
  using (bucket_id = 'campaigns'
    and (select private.is_admin(array['operations']::public.admin_role[])));

-- Either participant may close an accepted connection. A declined/blocked pair
-- cannot be reopened without a separate, moderated flow.
drop policy hero_connections_hero_response on public.hero_connections;
drop policy hero_connections_customer_cancel on public.hero_connections;
create policy hero_connections_update on public.hero_connections for update to authenticated
using ((hero_id=(select auth.uid()) or customer_id=(select auth.uid()))
  and status in ('pending','accepted'))
with check ((hero_id=(select auth.uid()) and status in ('accepted','declined','blocked'))
  or (customer_id=(select auth.uid()) and status in ('declined','blocked')));

-- A failed metadata write can leave a privately owned upload. Let its owner
-- clear only unreferenced files; files attached to tasks or quotes stay intact.
create policy task_request_media_delete_orphan on storage.objects for delete to authenticated
using (bucket_id='task-request-media' and owner_id=(select auth.uid())::text
  and not exists(select 1 from public.task_media m where m.storage_path=name));
create policy quote_proposal_audio_delete_orphan on storage.objects for delete to authenticated
using (bucket_id='quote-proposal-audio' and owner_id=(select auth.uid())::text
  and not exists(select 1 from public.quote_media m where m.storage_path=name));

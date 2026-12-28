# Supabase table, Auth, Storage, and Realtime surfaces

RPCs are only one part of the application integration. The repository also uses managed Supabase services through the supported SDK. Their generic wire paths are not custom Taskro HTTP handlers, and table presence does not grant every CRUD method.

## Direct table reads and selected writes

```js
const { data, error } = await supabase
  .from('tasks')
  .select('id,status,version')
  .eq('id', taskId)
  .maybeSingle();
if (error) throw error;
// null means no visible matching row; it does not prove global nonexistence.
```

This SDK query uses `/rest/v1/tasks` with filters and response preferences. RLS and grants decide visibility. Avoid unbounded selects, preserve stable ordering for pagination, and distinguish no visible rows from operational emptiness. Mutating a task with direct `update()` is not a replacement for its transactional workflow RPC.

The [generated source inventory](../reference/supabase-rpc.md) lists actual direct table literals and call sites. Its list is a usage inventory, not a complete column schema or permission matrix. Task, conversation, direct-connection, payment, and profile resources have different access rules.

## Auth sessions

Use the SDK's email/password, sign-out, recovery, and session methods where implemented in the app. Identity services have provider-specific settings, rate limits, and redirect requirements. This documentation does not invent custom `/api/login`, `/api/register`, or `/api/forgot-password` Next.js routes. Firebase exchange is a separate optional bridge; task completion codes are database operations rather than login SMS codes.

## Storage upload and signed reads

```js
const uploaded = await supabase.storage.from(bucket).upload(objectPath, file, {
  contentType: file.type,
  upsert: false,
});
if (uploaded.error) throw uploaded.error;
// Save application metadata through its permitted operation next.
const signed = await supabase.storage.from(bucket).createSignedUrl(objectPath, 60);
if (signed.error) throw signed.error;
```

`bucket` and `objectPath` are placeholders governed by the actual feature's path, size, MIME, and ownership rules. Sixty seconds is an illustrative requested expiry, not the application-wide value. Check the specific bucket before using either operation. Private task media, KYC, finance receipts, and published receiving QR have different readers; public avatars are a separate surface. An upload and metadata insert are separate writes and can partially fail. Persist object identifiers, not expiring signed URLs.

## Realtime and signaling

```js
const channel = supabase.channel('authorized-task-updates')
  .on('postgres_changes', {
    event: 'UPDATE', schema: 'public', table: 'tasks', filter: `id=eq.${taskId}`,
  }, () => reloadAuthorizedTask())
  .subscribe();
// On teardown:
await supabase.removeChannel(channel);
```

This is a usage shape, not proof of publication membership or channel authorization. Reload persisted state after reconnect; event delivery is not a durable replay log. Calls exchange signaling through the current task/direct-connection implementation and then use direct WebRTC media, without TURN. Realtime signaling success does not guarantee a media path through restrictive networks.

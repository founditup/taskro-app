# OP-083: select task_media

**GET `/rest/v1/task_media`**

[Resource guide index](README.md) · [120-operation catalog](../operations/README.md) · [Authentication](../authentication.md) · [Recovery](../errors-and-retries.md)

## Responsibility

Task request media metadata and Storage objects are separate. Preserve uploader, task, type, size and object-path relationships and recover partial failures.

## Service boundary

Base: the configured Supabase project URL. The SDK turns this query into PostgREST requests. Use the current account session and publishable project key, preserving the feature’s query filters and response preferences.

## Access and prerequisites

Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.

1. Confirm the intended project, active account/audience and current session.
2. Load current ownership, relationship, membership and resource state required by this feature.
3. Preserve server grants, RLS and Storage policies; a UI control or visible ID is not a permission grant.
4. Use isolated fixtures for testing rather than production customer records.

## Inputs and wire behavior

Projection, filters, ordering, cardinality and pagination from the source query. Do not replace a constrained query with unbounded access.

| Observation | Input / modifier | Value or source expression |
| --- | --- | --- |
| Ordering / window | ` order ` | ` "created_at" ` |
| Query predicate | ` eq ` | ` "task_id", taskId ` |
| Result projection | ` select ` | ` "id,kind,storage_path,mime_type" ` |
| Result cardinality | ` maybeSingle ` | ` SDK object / no-row semantics apply ` |
| Query predicate | ` eq ` | ` 'uploaded_by', draft.owner ` |
| Query predicate | ` eq ` | ` 'task_id', taskId ` |
| Query predicate | ` eq ` | ` 'id', media.id ` |
| Result projection | ` select ` | ` 'id' ` |
| Result projection | ` select ` | ` 'id,storage_path' ` |
| Ordering / window | ` order ` | ` 'created_at' ` |
| Result projection | ` select ` | ` 'id,task_id,kind,storage_path,mime_type,size_bytes' ` |

These are expressions observed across the linked call sites, not a universal required-field schema. Some rows describe different callers or conditional branches. Variables/spreads must be resolved in their owning feature; SQL and provider validation can impose additional constraints. Do not combine every listed predicate or body field into an invented request.

## Response expectations

Visible rows, with SDK single/maybeSingle changing cardinality and empty-result behavior. The selected columns in source define the projection.

An array query, `.single()` and `.maybeSingle()` have different no-row and cardinality behavior. A mutation without a return projection does not promise a resource body. Check the exact call and SDK error before continuing.

## Failure and retry handling

- Authentication failure: refresh or reauthenticate through the supported app flow; preserve audience boundaries.
- Permission denial: inspect the intended relationship and current policy. Do not retry using a privileged key in the client.
- Validation/state failure: correct the request or reload the authoritative record; unchanged retries are not a repair.
- Transient read failure: use bounded backoff and a visible retry state. Do not replace unavailable data with fabricated values.
- Partial success: distinguish provider/Storage success from successful application metadata and subsequent workflow transitions.

## Source walkthroughs

### Call site 1

[apps/admin/components/task-brief.tsx:42](../../../apps/admin/components/task-brief.tsx#L42)

```ts
db.from("task_media").select("id,kind,storage_path,mime_type").eq("task_id", taskId).order("created_at")
```

### Call site 2

[apps/mobile/src/features/customer/taskMedia.ts:145](../../../apps/mobile/src/features/customer/taskMedia.ts#L145)

```ts
client.from('task_media').select('id').eq('id', media.id).eq('task_id', taskId).eq('uploaded_by', draft.owner).maybeSingle()
```

### Call site 3

[apps/mobile/src/features/customer/TaskMediaCard.tsx:12](../../../apps/mobile/src/features/customer/TaskMediaCard.tsx#L12)

```ts
requireSupabase().from('task_media').select('id,storage_path').eq('task_id', taskId)
```

### Call site 4

[apps/mobile/src/features/hero/quoteMedia/index.tsx:36](../../../apps/mobile/src/features/hero/quoteMedia/index.tsx#L36)

```ts
requireSupabase().from('task_media').select('id,task_id,kind,storage_path,mime_type,size_bytes').eq('task_id', taskId).order('created_at')
```

The excerpts use feature-owned variables and session context. They are not standalone runnable requests or supplied login credentials. Follow the source link for preceding validation and subsequent result checks.

## Suggested acceptance checks

- Positive case: use a legitimate fixture and actor for `select task_media`; verify the authorized result.
- Isolation case: repeat using an unrelated account and inspect the expected denial or restricted visibility.
- Lifecycle case: test stale/removed/blocked/unpublished state as applicable to this resource.
- Recovery case: simulate a failed response or reconnect, then reload authoritative state.
- Data handling: verify no secret, private evidence, exact customer location or session material enters public logs.

These are suggested procedures, not a report that live provider/database acceptance has been performed.

## Related contracts

- [Managed-service contract](../supabase-surfaces.md)
- [Response interpretation](../response-contracts.md)
- [Operational acceptance matrix](../../operations/acceptance-matrix.md)

Generated from `catalog.json` and source-observed expressions by `node scripts/generate-resource-guides.mjs`. Edit source/metadata and regenerate; do not hand-edit this generated page.

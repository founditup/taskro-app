# OP-044: select call_sessions

**GET `/rest/v1/call_sessions`**

[Resource guide index](README.md) · [120-operation catalog](../operations/README.md) · [Authentication](../authentication.md) · [Recovery](../errors-and-retries.md)

## Responsibility

Task-call session state is distinct from direct-connection call state. Signaling status alone does not prove a working WebRTC media path.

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
| Ordering / window | ` limit ` | ` 5 ` |
| Ordering / window | ` order ` | ` 'created_at', { ascending: false } ` |
| Query predicate | ` gt ` | ` 'created_at', new Date(Date.now() - 60000).toISOString() ` |
| Query predicate | ` is ` | ` 'ended_at', null ` |
| Query predicate | ` neq ` | ` 'caller_id', owner ` |
| Query predicate | ` eq ` | ` 'status', 'ringing' ` |
| Result projection | ` select ` | ` 'id,kind,created_at,task_id' ` |
| Result cardinality | ` maybeSingle ` | ` SDK object / no-row semantics apply ` |
| Query predicate | ` eq ` | ` 'id', callId ` |
| Result projection | ` select ` | ` 'id,task_id,customer_id,hero_id,caller_id,kind,status,created_at,answered_at,ended_at' ` |
| Query predicate | ` eq ` | ` 'task_id', taskId ` |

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

[apps/mobile/src/features/calls/IncomingCalls.tsx:26](../../../apps/mobile/src/features/calls/IncomingCalls.tsx#L26)

```ts
db.from('call_sessions').select('id,kind,created_at,task_id').eq('status', 'ringing').neq('caller_id', owner).is('ended_at', null).gt('created_at', new Date(Date.now() - 60000).toISOString()).order('created_at', { ascending: false }).limit(5)
```

### Call site 2

[apps/mobile/src/features/calls/signaling.ts:30](../../../apps/mobile/src/features/calls/signaling.ts#L30)

```ts
requireSupabase().from('call_sessions')
    .select('id,task_id,customer_id,hero_id,caller_id,kind,status,created_at,answered_at,ended_at')
    .eq('id', callId).maybeSingle()
```

### Call site 3

[apps/mobile/src/features/calls/signaling.ts:38](../../../apps/mobile/src/features/calls/signaling.ts#L38)

```ts
requireSupabase().from('call_sessions')
    .select('id,task_id,customer_id,hero_id,caller_id,kind,status,created_at,answered_at,ended_at')
    .eq('task_id', taskId).is('ended_at', null)
    .order('created_at', { ascending: false }).limit(5)
```

The excerpts use feature-owned variables and session context. They are not standalone runnable requests or supplied login credentials. Follow the source link for preceding validation and subsequent result checks.

## Suggested acceptance checks

- Positive case: use a legitimate fixture and actor for `select call_sessions`; verify the authorized result.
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

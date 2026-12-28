# OP-054: select hero_connections

**GET `/rest/v1/hero_connections`**

[Resource guide index](README.md) · [120-operation catalog](../operations/README.md) · [Authentication](../authentication.md) · [Recovery](../errors-and-retries.md)

## Responsibility

Requested, accepted, declined and blocked relationships have different consequences. A request submission does not immediately authorize direct chat or calling.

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
| Ordering / window | ` limit ` | ` 100 ` |
| Ordering / window | ` order ` | ` 'created_at', { ascending: false } ` |
| Ordering / window | ` limit ` | ` 1, { referencedTable: 'direct_messages' } ` |
| Ordering / window | ` order ` | ` 'created_at', { referencedTable: 'direct_messages', ascending: false } ` |
| Query predicate | ` in ` | ` 'status', ['pending', 'accepted'] ` |
| Query predicate | ` eq ` | ` role === 'hero' ? 'hero_id' : 'customer_id', me.id ` |
| Result projection | ` select ` | ` 'id,customer_id,hero_id,status,created_at,direct_messages(body,kind,created_at)' ` |
| Ordering / window | ` order ` | ` 'updated_at', { ascending: false } ` |
| Result projection | ` select ` | ` 'id,customer_id,hero_id,requested_by,status,created_at,updated_at' ` |
| Ordering / window | ` limit ` | ` 1 ` |
| Query predicate | ` eq ` | ` 'id', connectionId ` |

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

[apps/mobile/src/features/chat/inbox.ts:17](../../../apps/mobile/src/features/chat/inbox.ts#L17)

```ts
db.from('hero_connections').select('id,customer_id,hero_id,status,created_at,direct_messages(body,kind,created_at)')
      .eq(role === 'hero' ? 'hero_id' : 'customer_id', me.id).in('status', ['pending', 'accepted'])
      .order('created_at', { referencedTable: 'direct_messages', ascending: false }).limit(1, { referencedTable: 'direct_messages' }).order('created_at', { ascending: false }).limit(100)
```

### Call site 2

[apps/mobile/src/features/connections/data.ts:30](../../../apps/mobile/src/features/connections/data.ts#L30)

```ts
client.from('hero_connections').select('id,customer_id,hero_id,requested_by,status,created_at,updated_at').eq(role === 'hero' ? 'hero_id' : 'customer_id', me.id).order('updated_at', { ascending: false }).limit(100)
```

### Call site 3

[apps/mobile/src/features/connections/data.ts:76](../../../apps/mobile/src/features/connections/data.ts#L76)

```ts
client.from('hero_connections').select('id,customer_id,hero_id,requested_by,status,created_at,updated_at').eq('id', connectionId).eq(role === 'hero' ? 'hero_id' : 'customer_id', me.id).limit(1)
```

The excerpts use feature-owned variables and session context. They are not standalone runnable requests or supplied login credentials. Follow the source link for preceding validation and subsequent result checks.

## Suggested acceptance checks

- Positive case: use a legitimate fixture and actor for `select hero_connections`; verify the authorized result.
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

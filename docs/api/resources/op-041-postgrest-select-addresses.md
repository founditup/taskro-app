# OP-041: select addresses

**GET `/rest/v1/addresses`**

[Resource guide index](README.md) · [120-operation catalog](../operations/README.md) · [Authentication](../authentication.md) · [Recovery](../errors-and-retries.md)

## Responsibility

Address writes save an account-owned place. Resolve the selected suggestion and preserve the address/pin relationship before using it as a task stop.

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
| Ordering / window | ` limit ` | ` 1 ` |
| Ordering / window | ` order ` | ` 'is_favorite', { ascending: false } ` |
| Query predicate | ` eq ` | ` 'user_id', id ` |
| Result projection | ` select ` | ` 'label,address_line1,city' ` |
| Ordering / window | ` order ` | ` 'created_at', { ascending: false } ` |
| Query predicate | ` eq ` | ` 'user_id', auth.user.id ` |
| Result projection | ` select ` | ` addressColumns ` |
| Query predicate | ` eq ` | ` 'label', WORK_BASE_LABEL ` |
| Query predicate | ` is ` | ` 'business_id', null ` |
| Query predicate | ` eq ` | ` 'user_id', userId ` |
| Result projection | ` select ` | ` 'id,user_id,label,address_line1,city,state,latitude,longitude,instructions' ` |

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

[apps/mobile/app/(customer)/home.tsx:18](../../../apps/mobile/app/%28customer%29/home.tsx#L18)

```ts
requireSupabase().from('addresses').select('label,address_line1,city').eq('user_id', id).order('is_favorite', { ascending: false }).limit(1)
```

### Call site 2

[apps/mobile/app/account.tsx:54](../../../apps/mobile/app/account.tsx#L54)

```ts
client.from('addresses').select(addressColumns).eq('user_id', auth.user.id).order('created_at', { ascending: false })
```

### Call site 3

[apps/mobile/src/features/hero/location/workBase.ts:28](../../../apps/mobile/src/features/hero/location/workBase.ts#L28)

```ts
requireSupabase().from('addresses')
    .select('id,user_id,label,address_line1,city,state,latitude,longitude,instructions')
    .eq('user_id', userId).is('business_id', null).eq('label', WORK_BASE_LABEL)
    .order('created_at', { ascending: false }).limit(1)
```

The excerpts use feature-owned variables and session context. They are not standalone runnable requests or supplied login credentials. Follow the source link for preceding validation and subsequent result checks.

## Suggested acceptance checks

- Positive case: use a legitimate fixture and actor for `select addresses`; verify the authorized result.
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

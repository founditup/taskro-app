# OP-040: insert addresses

**POST `/rest/v1/addresses`**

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

Feature-specific JSON values plus the source filters. A permitted direct write is not a substitute for a workflow RPC.

| Observation | Input / modifier | Value or source expression |
| --- | --- | --- |
| Result cardinality | ` single ` | ` SDK object / no-row semantics apply ` |
| Result projection | ` select ` | ` addressColumns ` |
| Observed body field | ` user_id ` | ` profile.id ` |
| Observed body field | ` label ` | ` address.label.trim() ` |
| Observed body field | ` address_line1 ` | ` address.address_line1.trim() ` |
| Observed body field | ` city ` | ` address.city.trim() ` |
| Observed body field | ` state ` | ` address.state.trim() ` |
| Observed body field | ` postal_code ` | ` address.postal_code.trim() \|\| null ` |
| Observed body field | ` latitude ` | ` point.latitude ` |
| Observed body field | ` longitude ` | ` point.longitude ` |
| Result projection | ` select ` | ` 'id,user_id,label,address_line1,city,state,latitude,longitude,instructions' ` |
| Feature-supplied fields | ` insert ` | ` ...values ` |
| Observed body field | ` user_id ` | ` userId ` |
| Observed body field | ` business_id ` | ` null ` |

These are expressions observed across the linked call sites, not a universal required-field schema. Some rows describe different callers or conditional branches. Variables/spreads must be resolved in their owning feature; SQL and provider validation can impose additional constraints. Do not combine every listed predicate or body field into an invented request.

## Response expectations

SDK data/error. Returned rows depend on .select() and cardinality preferences; a bare mutation does not promise a complete resource.

An array query, `.single()` and `.maybeSingle()` have different no-row and cardinality behavior. A mutation without a return projection does not promise a resource body. Check the exact call and SDK error before continuing.

## Failure and retry handling

- Authentication failure: refresh or reauthenticate through the supported app flow; preserve audience boundaries.
- Permission denial: inspect the intended relationship and current policy. Do not retry using a privileged key in the client.
- Validation/state failure: correct the request or reload the authoritative record; unchanged retries are not a repair.
- Timeout after a write: read current state before retrying. This operation has no inferred universal idempotency header.
- Partial success: distinguish provider/Storage success from successful application metadata and subsequent workflow transitions.

## Source walkthroughs

### Call site 1

[apps/mobile/app/account.tsx:88](../../../apps/mobile/app/account.tsx#L88)

```ts
client.from('addresses').insert({ user_id: profile.id, label: address.label.trim(), address_line1: address.address_line1.trim(), city: address.city.trim(), state: address.state.trim(), postal_code: address.postal_code.trim() || null, latitude: point.latitude, longitude: point.longitude }).select(addressColumns).single()
```

### Call site 2

[apps/mobile/src/features/hero/location/workBase.ts:55](../../../apps/mobile/src/features/hero/location/workBase.ts#L55)

```ts
client.from('addresses').insert({ ...values, user_id: userId, business_id: null })
      .select('id,user_id,label,address_line1,city,state,latitude,longitude,instructions').single()
```

The excerpts use feature-owned variables and session context. They are not standalone runnable requests or supplied login credentials. Follow the source link for preceding validation and subsequent result checks.

## Suggested acceptance checks

- Positive case: use a legitimate fixture and actor for `insert addresses`; verify the authorized result.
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

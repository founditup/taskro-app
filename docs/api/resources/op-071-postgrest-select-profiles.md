# OP-071: select profiles

**GET `/rest/v1/profiles`**

[Resource guide index](README.md) · [120-operation catalog](../operations/README.md) · [Authentication](../authentication.md) · [Recovery](../errors-and-retries.md)

## Responsibility

Profile detail edits must not self-elevate account role, status or admin membership. Clear account-scoped caches when switching identities.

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
| Result cardinality | ` single ` | ` SDK object / no-row semantics apply ` |
| Query predicate | ` eq ` | ` 'id', userId ` |
| Result projection | ` select ` | ` 'id,role,status,deleted_at' ` |
| Query predicate | ` eq ` | ` "id", user.id ` |
| Result projection | ` select ` | ` "full_name,status" ` |
| Query predicate | ` eq ` | ` 'id', id ` |
| Result projection | ` select ` | ` 'full_name' ` |
| Query predicate | ` in ` | ` 'id', heroIds ` |
| Result projection | ` select ` | ` 'id,full_name' ` |
| Query predicate | ` eq ` | ` "id", task.assigned_hero_id ` |
| Result projection | ` select ` | ` "full_name" ` |
| Query predicate | ` is ` | ` 'deleted_at', null ` |
| Query predicate | ` eq ` | ` 'id', auth.user.id ` |
| Result projection | ` select ` | ` profileColumns ` |
| Query predicate | ` eq ` | ` 'id', identity.data.user.id ` |
| Result projection | ` select ` | ` 'role,status' ` |
| Result projection | ` select ` | ` 'role' ` |
| Query predicate | ` in ` | ` 'id', direct.map(call => call.caller_id) ` |
| Result projection | ` select ` | ` 'id,full_name,avatar_path' ` |
| Query predicate | ` eq ` | ` 'id', data.user.id ` |
| Query predicate | ` eq ` | ` 'id', task.assigned_hero_id ` |
| Query predicate | ` in ` | ` 'id', ids ` |
| Ordering / window | ` limit ` | ` 1 ` |
| Result projection | ` select ` | ` 'id,full_name,role,status,avatar_path' ` |
| Query predicate | ` eq ` | ` 'status', 'active' ` |
| Query predicate | ` eq ` | ` 'role', 'hero' ` |
| Query predicate | ` in ` | ` 'id', heroes.map(hero => hero.user_id) ` |
| Query predicate | ` eq ` | ` 'id', heroId ` |
| Query predicate | ` eq ` | ` 'id', partnerId ` |
| Result projection | ` select ` | ` 'id,full_name,phone,role,status,created_at,avatar_path' ` |
| Query predicate | ` eq ` | ` 'id', owner ` |
| Result projection | ` select ` | ` 'avatar_path' ` |
| Result projection | ` select ` | ` 'id,full_name,phone,role,status,avatar_path' ` |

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

[apps/admin/app/api/firebase/session/route.ts:83](../../../apps/admin/app/api/firebase/session/route.ts#L83)

```ts
admin.from('profiles').select('id,role,status,deleted_at').eq('id', userId).single()
```

### Call site 2

[apps/admin/lib/supabase.ts:26](../../../apps/admin/lib/supabase.ts#L26)

```ts
db.from("profiles").select("full_name,status").eq("id", user.id).single()
```

### Call site 3

[apps/mobile/app/(customer)/home.tsx:17](../../../apps/mobile/app/%28customer%29/home.tsx#L17)

```ts
requireSupabase().from('profiles').select('full_name').eq('id', id)
```

### Call site 4

[apps/mobile/app/(customer)/quotes.tsx:32](../../../apps/mobile/app/%28customer%29/quotes.tsx#L32)

```ts
client.from('profiles').select('id,full_name').in('id', heroIds)
```

### Call site 5

[apps/mobile/app/(customer)/track.tsx:84](../../../apps/mobile/app/%28customer%29/track.tsx#L84)

```ts
client
                  .from("profiles")
                  .select("full_name")
                  .eq("id", task.assigned_hero_id)
```

### Call site 6

[apps/mobile/app/account.tsx:53](../../../apps/mobile/app/account.tsx#L53)

```ts
client.from('profiles').select(profileColumns).eq('id', auth.user.id).is('deleted_at', null).single()
```

### Call site 7

[apps/mobile/app/hero/business.tsx:29](../../../apps/mobile/app/hero/business.tsx#L29)

```ts
requireSupabase().from('profiles').select('role,status').eq('id', identity.data.user.id).single()
```

### Call site 8

[apps/mobile/src/features/analytics/data.ts:10](../../../apps/mobile/src/features/analytics/data.ts#L10)

```ts
client.from('profiles').select('role').eq('id', userId).single()
```

### Call site 9

[apps/mobile/src/features/calls/IncomingCalls.tsx:30](../../../apps/mobile/src/features/calls/IncomingCalls.tsx#L30)

```ts
db.from('profiles').select('id,full_name,avatar_path').in('id', direct.map(call => call.caller_id))
```

### Call site 10

[apps/mobile/src/features/chat/data.ts:21](../../../apps/mobile/src/features/chat/data.ts#L21)

```ts
client.from('profiles').select('role,status').eq('id', data.user.id)
```

### Call site 11

[apps/mobile/src/features/chat/data.ts:63](../../../apps/mobile/src/features/chat/data.ts#L63)

```ts
client.from('profiles').select('full_name').eq('id', task.assigned_hero_id)
```

### Call site 12

[apps/mobile/src/features/chat/inbox.ts:27](../../../apps/mobile/src/features/chat/inbox.ts#L27)

```ts
db.from('profiles').select('id,full_name,avatar_path').in('id', ids)
```

### Call site 13

[apps/mobile/src/features/connections/data.ts:21](../../../apps/mobile/src/features/connections/data.ts#L21)

```ts
client.from('profiles').select('id,full_name,role,status,avatar_path').eq('id', data.user.id).limit(1)
```

### Call site 14

[apps/mobile/src/features/connections/data.ts:32](../../../apps/mobile/src/features/connections/data.ts#L32)

```ts
client.from('profiles').select('id,full_name,role,status,avatar_path').in('id', ids)
```

### Call site 15

[apps/mobile/src/features/connections/data.ts:42](../../../apps/mobile/src/features/connections/data.ts#L42)

```ts
client.from('profiles').select('id,full_name,role,status,avatar_path').in('id', heroes.map(hero => hero.user_id)).eq('role', 'hero').eq('status', 'active')
```

### Call site 16

[apps/mobile/src/features/connections/data.ts:52](../../../apps/mobile/src/features/connections/data.ts#L52)

```ts
client.from('profiles').select('id,full_name,role,status,avatar_path').eq('id', heroId).eq('role', 'hero').eq('status', 'active').limit(1)
```

### Call site 17

[apps/mobile/src/features/connections/data.ts:79](../../../apps/mobile/src/features/connections/data.ts#L79)

```ts
client.from('profiles').select('id,full_name,role,status,avatar_path').eq('id', partnerId).limit(1)
```

### Call site 18

[apps/mobile/src/features/hero/live.ts:63](../../../apps/mobile/src/features/hero/live.ts#L63)

```ts
client.from('profiles').select('id,full_name,phone,role,status,created_at,avatar_path').eq('id', id).single()
```

### Call site 19

[apps/mobile/src/features/profile/photoStorage.ts:24](../../../apps/mobile/src/features/profile/photoStorage.ts#L24)

```ts
db.from('profiles').select('avatar_path').eq('id', owner).single()
```

### Call site 20

[apps/mobile/src/lib/auth.ts:18](../../../apps/mobile/src/lib/auth.ts#L18)

```ts
requireSupabase().from('profiles')
    .select('id,full_name,phone,role,status,avatar_path').eq('id', userId).single()
```

The excerpts use feature-owned variables and session context. They are not standalone runnable requests or supplied login credentials. Follow the source link for preceding validation and subsequent result checks.

## Suggested acceptance checks

- Positive case: use a legitimate fixture and actor for `select profiles`; verify the authorized result.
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

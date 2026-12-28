# OP-058: select hero_profiles

**GET `/rest/v1/hero_profiles`**

[Resource guide index](README.md) · [120-operation catalog](../operations/README.md) · [Authentication](../authentication.md) · [Recovery](../errors-and-retries.md)

## Responsibility

Worker profile changes and online availability are separate from task claim authorization. Current identity, online/GPS checks and task prerequisites still govern claiming.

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
| Query predicate | ` in ` | ` 'user_id', heroIds ` |
| Result projection | ` select ` | ` 'user_id,verification_badge,rating_average,rating_count,completed_tasks,bio' ` |
| Result cardinality | ` single ` | ` SDK object / no-row semantics apply ` |
| Query predicate | ` eq ` | ` 'user_id', owner ` |
| Result projection | ` select ` | ` 'bio,service_radius_m' ` |
| Query predicate | ` eq ` | ` 'user_id', task.assigned_hero_id ` |
| Result projection | ` select ` | ` 'bio,verification_badge,rating_average,rating_count,completed_tasks' ` |
| Ordering / window | ` limit ` | ` 100 ` |
| Ordering / window | ` order ` | ` 'completed_tasks', { ascending: false } ` |
| Result projection | ` select ` | ` 'user_id,bio,rating_average,rating_count,completed_tasks,kyc_status' ` |
| Ordering / window | ` limit ` | ` 1 ` |
| Query predicate | ` eq ` | ` 'user_id', heroId ` |
| Query predicate | ` eq ` | ` 'user_id', id ` |
| Result projection | ` select ` | ` 'user_id,bio,is_online,kyc_status,rating_average,rating_count,completed_tasks,service_radius_m,max_task_distance_m' ` |
| Query predicate | ` eq ` | ` 'user_id', userId ` |
| Result projection | ` select ` | ` 'bio' ` |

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

[apps/mobile/app/(customer)/quotes.tsx:33](../../../apps/mobile/app/%28customer%29/quotes.tsx#L33)

```ts
client.from('hero_profiles').select('user_id,verification_badge,rating_average,rating_count,completed_tasks,bio').in('user_id', heroIds)
```

### Call site 2

[apps/mobile/app/onboarding/complete-profile.tsx:36](../../../apps/mobile/app/onboarding/complete-profile.tsx#L36)

```ts
requireSupabase().from('hero_profiles').select('bio,service_radius_m').eq('user_id', owner).single().then(result => {
      if (!alive) return;
      if (result.error || !result.data) setLoadError('Unable to load work preferences. Please retry.');
      else { setBio(result.data.bio ?? ''); setRadius(String(result.data.service_radius_m / 1000)); setLoadError(''); }
      setLoading(false);
    })
```

### Call site 3

[apps/mobile/src/features/chat/data.ts:64](../../../apps/mobile/src/features/chat/data.ts#L64)

```ts
client.from('hero_profiles').select('bio,verification_badge,rating_average,rating_count,completed_tasks').eq('user_id', task.assigned_hero_id)
```

### Call site 4

[apps/mobile/src/features/connections/data.ts:40](../../../apps/mobile/src/features/connections/data.ts#L40)

```ts
client.from('hero_profiles').select('user_id,bio,rating_average,rating_count,completed_tasks,kyc_status').order('completed_tasks', { ascending: false }).limit(100)
```

### Call site 5

[apps/mobile/src/features/connections/data.ts:51](../../../apps/mobile/src/features/connections/data.ts#L51)

```ts
client.from('hero_profiles').select('user_id,bio,rating_average,rating_count,completed_tasks,kyc_status').eq('user_id', heroId).limit(1)
```

### Call site 6

[apps/mobile/src/features/hero/live.ts:64](../../../apps/mobile/src/features/hero/live.ts#L64)

```ts
client.from('hero_profiles').select('user_id,bio,is_online,kyc_status,rating_average,rating_count,completed_tasks,service_radius_m,max_task_distance_m').eq('user_id', id).single()
```

### Call site 7

[apps/mobile/src/lib/auth.ts:27](../../../apps/mobile/src/lib/auth.ts#L27)

```ts
requireSupabase().from('hero_profiles').select('bio').eq('user_id', userId).single()
```

The excerpts use feature-owned variables and session context. They are not standalone runnable requests or supplied login credentials. Follow the source link for preceding validation and subsequent result checks.

## Suggested acceptance checks

- Positive case: use a legitimate fixture and actor for `select hero_profiles`; verify the authorized result.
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

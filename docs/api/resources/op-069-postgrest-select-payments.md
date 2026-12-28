# OP-069: select payments

**GET `/rest/v1/payments`**

[Resource guide index](README.md) · [120-operation catalog](../operations/README.md) · [Authentication](../authentication.md) · [Recovery](../errors-and-retries.md)

## Responsibility

Payment rows are operational records. Do not infer an automatic gateway charge, refund, transfer or worker payout from a read result.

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
| Query predicate | ` eq ` | ` "status", "captured" ` |
| Query predicate | ` in ` | ` "task_id", taskIds ` |
| Result projection | ` select ` | ` "id,task_id,status,provider,provider_reference,amount_paise,captured_paise,provider_payload,captured_at,created_at" ` |
| Ordering / window | ` order ` | ` 'created_at', { ascending: false } ` |
| Query predicate | ` eq ` | ` 'payer_id', await userId() ` |
| Query predicate | ` in ` | ` 'task_id', taskIds ` |
| Result projection | ` select ` | ` 'id,task_id,kind,status,amount_paise,captured_paise,refunded_paise,currency,captured_at' ` |
| Query predicate | ` eq ` | ` 'kind', 'task_charge' ` |
| Query predicate | ` in ` | ` 'task_id', onlineIds ` |
| Result projection | ` select ` | ` 'id,task_id,status,amount_paise,captured_paise,refunded_paise,created_at' ` |
| Query predicate | ` eq ` | ` 'task_id', id ` |
| Result projection | ` select ` | ` 'id,status,amount_paise,captured_paise,refunded_paise,created_at' ` |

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

[apps/admin/components/offline-payments.tsx:67](../../../apps/admin/components/offline-payments.tsx#L67)

```ts
getSupabase().from("payments").select("id,task_id,status,provider,provider_reference,amount_paise,captured_paise,provider_payload,captured_at,created_at")
            .in("task_id", taskIds).eq("status", "captured")
```

### Call site 2

[apps/mobile/src/features/customer/payment.ts:71](../../../apps/mobile/src/features/customer/payment.ts#L71)

```ts
requireSupabase().from('payments')
    .select('id,task_id,kind,status,amount_paise,captured_paise,refunded_paise,currency,captured_at')
    .in('task_id', taskIds).eq('payer_id', await userId()).order('created_at', { ascending: false })
```

### Call site 3

[apps/mobile/src/features/hero/live.ts:87](../../../apps/mobile/src/features/hero/live.ts#L87)

```ts
client.from('payments').select('id,task_id,status,amount_paise,captured_paise,refunded_paise,created_at').in('task_id', onlineIds).eq('kind', 'task_charge').order('created_at', { ascending: false })
```

### Call site 4

[apps/mobile/src/features/hero/live.ts:98](../../../apps/mobile/src/features/hero/live.ts#L98)

```ts
client.from('payments').select('id,status,amount_paise,captured_paise,refunded_paise,created_at').eq('task_id', id).eq('kind', 'task_charge').order('created_at', { ascending: false })
```

The excerpts use feature-owned variables and session context. They are not standalone runnable requests or supplied login credentials. Follow the source link for preceding validation and subsequent result checks.

## Suggested acceptance checks

- Positive case: use a legitimate fixture and actor for `select payments`; verify the authorized result.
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

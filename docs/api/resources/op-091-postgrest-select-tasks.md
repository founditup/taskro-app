# OP-091: select tasks

**GET `/rest/v1/tasks`**

[Resource guide index](README.md) · [120-operation catalog](../operations/README.md) · [Authentication](../authentication.md) · [Recovery](../errors-and-retries.md)

## Responsibility

Direct insertion is part of draft construction, not a substitute for submit/approval/claim/transition RPCs. Preserve current task version and authoritative status prerequisites.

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
| Ordering / window | ` limit ` | ` 6 ` |
| Ordering / window | ` order ` | ` "created_at", { ascending: false } ` |
| Result projection | ` select ` | ` "id,task_number,title,status,approval_status,approval_requested_at,pricing_status,customer_budget_paise,created_at" ` |
| Ordering / window | ` limit ` | ` 100 ` |
| Query predicate | ` eq ` | ` "payment_method", "online" ` |
| Result projection | ` select ` | ` "id,task_number,title,customer_budget_paise,payment_method,status,created_at" ` |
| Result cardinality | ` single ` | ` SDK object / no-row semantics apply ` |
| Ordering / window | ` order ` | ` "id", { referencedTable: "task_pricing_entries", ascending: false } ` |
| Query predicate | ` eq ` | ` "id", taskId ` |
| Result projection | ` select ` | ` "id,status,pricing_status,approval_status,approval_requested_at,version,expires_at,customer_budget_paise,customer_id,payment_method,task_pricing_entries(id,actor_id,kind,message,amount_paise,created_at)" ` |
| Query predicate | ` eq ` | ` 'customer_id', owner ` |
| Query predicate | ` eq ` | ` 'id', taskId ` |
| Result projection | ` select ` | ` 'id,title,task_number,status,booking_mode,assigned_hero_id' ` |
| Query predicate | ` eq ` | ` "customer_id", await userId() ` |
| Query predicate | ` eq ` | ` "id", id ` |
| Result projection | ` select ` | ` "*,task_stops(*),task_pricing_entries(id,kind,actor_id,message,amount_paise)" ` |
| Result projection | ` select ` | ` 'id,title,description,task_number,booking_mode,status,assigned_hero_id,customer_budget_paise,estimated_duration_minutes,expires_at' ` |
| Ordering / window | ` range ` | ` offset, offset + pageSize - 1 ` |
| Ordering / window | ` order ` | ` 'id', { ascending: false } ` |
| Ordering / window | ` order ` | ` 'created_at', { ascending: false } ` |
| Query predicate | ` lt ` | ` 'created_at', end.toISOString() ` |
| Query predicate | ` gte ` | ` 'created_at', start.toISOString() ` |
| Query predicate | ` eq ` | ` role === 'hero' ? 'assigned_hero_id' : 'customer_id', userId ` |
| Result projection | ` select ` | ` 'id,created_at,status,expires_at,categories(name)' ` |
| Result cardinality | ` maybeSingle ` | ` SDK object / no-row semantics apply ` |
| Query predicate | ` eq ` | ` 'id', effectiveTask ` |
| Result projection | ` select ` | ` 'title' ` |
| Query predicate | ` eq ` | ` role === 'customer' ? 'customer_id' : 'assigned_hero_id', owner ` |
| Query predicate | ` in ` | ` 'id', conversations.map(item => item.task_id) ` |
| Result projection | ` select ` | ` 'id,title,task_number,customer_id,assigned_hero_id,status' ` |
| Query predicate | ` eq ` | ` role === 'hero' ? 'assigned_hero_id' : 'customer_id', me.id ` |
| Query predicate | ` in ` | ` 'id', conversations.map(row => row.task_id) ` |
| Result projection | ` select ` | ` 'id,title,task_number' ` |
| Query predicate | ` eq ` | ` 'idempotency_key', draft.key ` |
| Result projection | ` select ` | ` '*' ` |
| Query predicate | ` eq ` | ` 'id', task.id ` |
| Query predicate | ` eq ` | ` 'customer_id', await userId() ` |
| Result projection | ` select ` | ` '*,task_stops(*)' ` |
| Query predicate | ` neq ` | ` 'status', 'draft' ` |
| Result projection | ` select ` | ` 'id,task_number,title,status,payment_method,customer_budget_paise' ` |
| Query predicate | ` eq ` | ` 'assigned_hero_id', id ` |
| Result projection | ` select ` | ` taskSelect ` |
| Query predicate | ` eq ` | ` 'id', id ` |
| Result projection | ` select ` | ` taskPreviewSelect ` |
| Ordering / window | ` limit ` | ` 200 ` |
| Query predicate | ` or ` | `` `expires_at.is.null,expires_at.gt.${new Date().toISOString()}` `` |
| Query predicate | ` is ` | ` 'assigned_hero_id', null ` |
| Query predicate | ` eq ` | ` 'approval_status', 'approved' ` |
| Query predicate | ` in ` | ` 'status', ['requested', 'finding_hero'] ` |
| Ordering / window | ` limit ` | ` 20 ` |
| Result projection | ` select ` | ` 'id,task_number,category_id,title,status,scheduled_for,customer_budget_paise,created_at' ` |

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

[apps/admin/components/admin-dashboard.tsx:288](../../../apps/admin/components/admin-dashboard.tsx#L288)

```ts
getSupabase().from("tasks").select("id,task_number,title,status,approval_status,approval_requested_at,pricing_status,customer_budget_paise,created_at").order("created_at", { ascending: false }).limit(6)
```

### Call site 2

[apps/admin/components/offline-payments.tsx:60](../../../apps/admin/components/offline-payments.tsx#L60)

```ts
getSupabase().from("tasks").select("id,task_number,title,customer_budget_paise,payment_method,status,created_at").eq("payment_method", "online").order("created_at", { ascending: false }).limit(100)
```

### Call site 3

[apps/admin/lib/task-pricing.ts:31](../../../apps/admin/lib/task-pricing.ts#L31)

```ts
getSupabase().from("tasks")
    .select("id,status,pricing_status,approval_status,approval_requested_at,version,expires_at,customer_budget_paise,customer_id,payment_method,task_pricing_entries(id,actor_id,kind,message,amount_paise,created_at)")
    .eq("id", taskId)
    .order("id", { referencedTable: "task_pricing_entries", ascending: false }).single()
```

### Call site 4

[apps/mobile/app/(customer)/quotes.tsx:25](../../../apps/mobile/app/%28customer%29/quotes.tsx#L25)

```ts
client.from('tasks').select('id,title,task_number,status,booking_mode,assigned_hero_id').eq('id', taskId).eq('customer_id', owner)
```

### Call site 5

[apps/mobile/app/(customer)/track.tsx:45](../../../apps/mobile/app/%28customer%29/track.tsx#L45)

```ts
client
          .from("tasks")
          .select("*,task_stops(*),task_pricing_entries(id,kind,actor_id,message,amount_paise)")
          .order("id", { referencedTable: "task_pricing_entries", ascending: false })
          .eq("id", id)
          .eq("customer_id", await userId())
```

### Call site 6

[apps/mobile/app/hero/quote.tsx:32](../../../apps/mobile/app/hero/quote.tsx#L32)

```ts
client.from('tasks').select('id,title,description,task_number,booking_mode,status,assigned_hero_id,customer_budget_paise,estimated_duration_minutes,expires_at').eq('id', taskId).single()
```

### Call site 7

[apps/mobile/src/features/analytics/data.ts:19](../../../apps/mobile/src/features/analytics/data.ts#L19)

```ts
client.from('tasks')
      .select('id,created_at,status,expires_at,categories(name)')
      .eq(role === 'hero' ? 'assigned_hero_id' : 'customer_id', userId)
      .gte('created_at', start.toISOString()).lt('created_at', end.toISOString())
      .order('created_at', { ascending: false }).order('id', { ascending: false })
      .range(offset, offset + pageSize - 1)
```

### Call site 8

[apps/mobile/src/features/calls/CallScreen.tsx:187](../../../apps/mobile/src/features/calls/CallScreen.tsx#L187)

```ts
requireSupabase().from('tasks').select('title').eq('id', effectiveTask).maybeSingle().then(({ data }) => {
      if (active && typeof data?.title === 'string') setTaskLabel(data.title);
    })
```

### Call site 9

[apps/mobile/src/features/chat/data.ts:43](../../../apps/mobile/src/features/chat/data.ts#L43)

```ts
client.from('tasks').select('id,title,task_number,customer_id,assigned_hero_id,status').in('id', conversations.map(item => item.task_id)).eq(role === 'customer' ? 'customer_id' : 'assigned_hero_id', owner)
```

### Call site 10

[apps/mobile/src/features/chat/inbox.ts:28](../../../apps/mobile/src/features/chat/inbox.ts#L28)

```ts
db.from('tasks').select('id,title,task_number').in('id', conversations.map(row => row.task_id)).eq(role === 'hero' ? 'assigned_hero_id' : 'customer_id', me.id)
```

### Call site 11

[apps/mobile/src/features/customer/draft.ts:78](../../../apps/mobile/src/features/customer/draft.ts#L78)

```ts
client.from('tasks').select('*').eq('customer_id', owner).eq('idempotency_key', draft.key)
```

### Call site 12

[apps/mobile/src/features/customer/draft.ts:87](../../../apps/mobile/src/features/customer/draft.ts#L87)

```ts
client.from('tasks').select('*').eq('customer_id', owner).eq('idempotency_key', draft.key)
```

### Call site 13

[apps/mobile/src/features/customer/draft.ts:133](../../../apps/mobile/src/features/customer/draft.ts#L133)

```ts
client.from('tasks').select('*').eq('id', task.id).eq('customer_id', owner)
```

### Call site 14

[apps/mobile/src/features/customer/draft.ts:144](../../../apps/mobile/src/features/customer/draft.ts#L144)

```ts
client.from('tasks').select('*').eq('id', task.id).eq('customer_id', owner)
```

### Call site 15

[apps/mobile/src/features/customer/live.tsx:147](../../../apps/mobile/src/features/customer/live.tsx#L147)

```ts
requireSupabase().from('tasks').select('*,task_stops(*)').eq('customer_id', await userId()).order('created_at', { ascending: false })
```

### Call site 16

[apps/mobile/src/features/customer/payment.ts:78](../../../apps/mobile/src/features/customer/payment.ts#L78)

```ts
client.from('tasks')
    .select('id,task_number,title,status,payment_method,customer_budget_paise')
    .eq('customer_id', await userId()).neq('status', 'draft')
```

### Call site 17

[apps/mobile/src/features/hero/live.ts:84](../../../apps/mobile/src/features/hero/live.ts#L84)

```ts
client.from('tasks').select(taskSelect).eq('assigned_hero_id', id).order('created_at', { ascending: false }).limit(100)
```

### Call site 18

[apps/mobile/src/features/hero/live.ts:93](../../../apps/mobile/src/features/hero/live.ts#L93)

```ts
client.from('tasks').select(taskPreviewSelect).eq('id', id).single()
```

### Call site 19

[apps/mobile/src/features/hero/live.ts:127](../../../apps/mobile/src/features/hero/live.ts#L127)

```ts
client.from('tasks').select(taskPreviewSelect).in('status', ['requested', 'finding_hero']).eq('approval_status', 'approved').is('assigned_hero_id', null).or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`).order('created_at', { ascending: false }).limit(200)
```

### Call site 20

[apps/mobile/src/lib/taskService.ts:15](../../../apps/mobile/src/lib/taskService.ts#L15)

```ts
supabase.from('tasks').select('id,task_number,category_id,title,status,scheduled_for,customer_budget_paise,created_at').order('created_at', { ascending: false }).limit(20)
```

The excerpts use feature-owned variables and session context. They are not standalone runnable requests or supplied login credentials. Follow the source link for preceding validation and subsequent result checks.

## Suggested acceptance checks

- Positive case: use a legitimate fixture and actor for `select tasks`; verify the authorized result.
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

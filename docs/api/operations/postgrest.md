# Direct database record operations

[120-operation index](README.md) · [API handbook](../README.md) · [Error recovery](../errors-and-retries.md)

These operations are observed in checked-in code/migrations. They are not newly implemented endpoints or proof of live deployment/provider permissions. Examples below are source excerpts with application variables, not standalone requests with supplied credentials.

## OP-040 — insert addresses

**POST `/rest/v1/addresses`**

**Access:** Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.

### Inputs and behavior

Feature-specific JSON values plus the source filters. A permitted direct write is not a substitute for a workflow RPC.

### Result and recovery

SDK data/error. Returned rows depend on .select() and cardinality preferences; a bare mutation does not promise a complete resource.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/mobile/app/account.tsx:88](../../../apps/mobile/app/account.tsx#L88)
- [apps/mobile/src/features/hero/location/workBase.ts:55](../../../apps/mobile/src/features/hero/location/workBase.ts#L55)

Representative application query (variables belong to the feature shown in the source link):

```ts
client.from('addresses').insert({ user_id: profile.id, label: address.label.trim(), address_line1: address.address_line1.trim(), city: address.city.trim(), state: address.state.trim(), postal_code: address.postal_code.trim() || null, latitude: point.latitude, longitude: point.longitude }).select(addressColumns).single()
```

## OP-041 — select addresses

**GET `/rest/v1/addresses`**

**Access:** Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.

### Inputs and behavior

Projection, filters, ordering, cardinality and pagination from the source query. Do not replace a constrained query with unbounded access.

### Result and recovery

Visible rows, with SDK single/maybeSingle changing cardinality and empty-result behavior. The selected columns in source define the projection.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/mobile/app/(customer)/home.tsx:18](../../../apps/mobile/app/%28customer%29/home.tsx#L18)
- [apps/mobile/app/account.tsx:54](../../../apps/mobile/app/account.tsx#L54)
- [apps/mobile/src/features/hero/location/workBase.ts:28](../../../apps/mobile/src/features/hero/location/workBase.ts#L28)

Representative application query (variables belong to the feature shown in the source link):

```ts
requireSupabase().from('addresses').select('label,address_line1,city').eq('user_id', id).order('is_favorite', { ascending: false }).limit(1)
```

## OP-042 — update addresses

**PATCH `/rest/v1/addresses`**

**Access:** Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.

### Inputs and behavior

Feature-specific JSON values plus the source filters. A permitted direct write is not a substitute for a workflow RPC.

### Result and recovery

SDK data/error. Returned rows depend on .select() and cardinality preferences; a bare mutation does not promise a complete resource.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/mobile/src/features/hero/location/workBase.ts:53](../../../apps/mobile/src/features/hero/location/workBase.ts#L53)

Representative application query (variables belong to the feature shown in the source link):

```ts
client.from('addresses').update(values).eq('id', existing.id).eq('user_id', userId).is('business_id', null)
      .select('id,user_id,label,address_line1,city,state,latitude,longitude,instructions').single()
```

## OP-043 — select admin_memberships

**GET `/rest/v1/admin_memberships`**

**Access:** Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.

### Inputs and behavior

Projection, filters, ordering, cardinality and pagination from the source query. Do not replace a constrained query with unbounded access.

### Result and recovery

Visible rows, with SDK single/maybeSingle changing cardinality and empty-result behavior. The selected columns in source define the projection.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/admin/lib/supabase.ts:25](../../../apps/admin/lib/supabase.ts#L25)

Representative application query (variables belong to the feature shown in the source link):

```ts
db.from("admin_memberships").select("role").eq("user_id", user.id)
```

## OP-044 — select call_sessions

**GET `/rest/v1/call_sessions`**

**Access:** Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.

### Inputs and behavior

Projection, filters, ordering, cardinality and pagination from the source query. Do not replace a constrained query with unbounded access.

### Result and recovery

Visible rows, with SDK single/maybeSingle changing cardinality and empty-result behavior. The selected columns in source define the projection.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/mobile/src/features/calls/IncomingCalls.tsx:26](../../../apps/mobile/src/features/calls/IncomingCalls.tsx#L26)
- [apps/mobile/src/features/calls/signaling.ts:30](../../../apps/mobile/src/features/calls/signaling.ts#L30)
- [apps/mobile/src/features/calls/signaling.ts:38](../../../apps/mobile/src/features/calls/signaling.ts#L38)

Representative application query (variables belong to the feature shown in the source link):

```ts
db.from('call_sessions').select('id,kind,created_at,task_id').eq('status', 'ringing').neq('caller_id', owner).is('ended_at', null).gt('created_at', new Date(Date.now() - 60000).toISOString()).order('created_at', { ascending: false }).limit(5)
```

## OP-045 — insert call_signals

**POST `/rest/v1/call_signals`**

**Access:** Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.

### Inputs and behavior

Feature-specific JSON values plus the source filters. A permitted direct write is not a substitute for a workflow RPC.

### Result and recovery

SDK data/error. Returned rows depend on .select() and cardinality preferences; a bare mutation does not promise a complete resource.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/mobile/src/features/calls/signaling.ts:69](../../../apps/mobile/src/features/calls/signaling.ts#L69)

Representative application query (variables belong to the feature shown in the source link):

```ts
requireSupabase().from('call_signals').insert({
    call_id: call.id, sender_id: senderId, recipient_id: recipientId, kind, payload,
  })
```

## OP-046 — select call_signals

**GET `/rest/v1/call_signals`**

**Access:** Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.

### Inputs and behavior

Projection, filters, ordering, cardinality and pagination from the source query. Do not replace a constrained query with unbounded access.

### Result and recovery

Visible rows, with SDK single/maybeSingle changing cardinality and empty-result behavior. The selected columns in source define the projection.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/mobile/src/features/calls/signaling.ts:76](../../../apps/mobile/src/features/calls/signaling.ts#L76)

Representative application query (variables belong to the feature shown in the source link):

```ts
requireSupabase().from('call_signals')
    .select('id,call_id,sender_id,recipient_id,kind,payload,created_at')
    .eq('call_id', callId).eq('recipient_id', recipientId)
    .order('id', { ascending: true }).limit(200)
```

## OP-047 — select categories

**GET `/rest/v1/categories`**

**Access:** Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.

### Inputs and behavior

Projection, filters, ordering, cardinality and pagination from the source query. Do not replace a constrained query with unbounded access.

### Result and recovery

Visible rows, with SDK single/maybeSingle changing cardinality and empty-result behavior. The selected columns in source define the projection.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/mobile/src/features/customer/live.tsx:146](../../../apps/mobile/src/features/customer/live.tsx#L146)

Representative application query (variables belong to the feature shown in the source link):

```ts
requireSupabase().from('categories').select('id,slug,name,description').eq('is_active', true).order('sort_order')
```

## OP-048 — select connection_calls

**GET `/rest/v1/connection_calls`**

**Access:** Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.

### Inputs and behavior

Projection, filters, ordering, cardinality and pagination from the source query. Do not replace a constrained query with unbounded access.

### Result and recovery

Visible rows, with SDK single/maybeSingle changing cardinality and empty-result behavior. The selected columns in source define the projection.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/mobile/src/features/calls/connectionSignaling.ts:5](../../../apps/mobile/src/features/calls/connectionSignaling.ts#L5)
- [apps/mobile/src/features/calls/connectionSignaling.ts:10](../../../apps/mobile/src/features/calls/connectionSignaling.ts#L10)

Representative application query (variables belong to the feature shown in the source link):

```ts
requireSupabase().from('connection_calls').select(columns).eq('id', id).maybeSingle()
```

## OP-049 — update connection_calls

**PATCH `/rest/v1/connection_calls`**

**Access:** Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.

### Inputs and behavior

Feature-specific JSON values plus the source filters. A permitted direct write is not a substitute for a workflow RPC.

### Result and recovery

SDK data/error. Returned rows depend on .select() and cardinality preferences; a bare mutation does not promise a complete resource.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/mobile/src/features/calls/connectionSignaling.ts:24](../../../apps/mobile/src/features/calls/connectionSignaling.ts#L24)
- [apps/mobile/src/features/calls/connectionSignaling.ts:29](../../../apps/mobile/src/features/calls/connectionSignaling.ts#L29)

Representative application query (variables belong to the feature shown in the source link):

```ts
requireSupabase().from('connection_calls').update({ status: 'active', answer_session: session }).eq('id', id).eq('status', 'ringing').select('id')
```

## OP-050 — select conversations

**GET `/rest/v1/conversations`**

**Access:** Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.

### Inputs and behavior

Projection, filters, ordering, cardinality and pagination from the source query. Do not replace a constrained query with unbounded access.

### Result and recovery

Visible rows, with SDK single/maybeSingle changing cardinality and empty-result behavior. The selected columns in source define the projection.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/mobile/app/(customer)/track.tsx:92](../../../apps/mobile/app/%28customer%29/track.tsx#L92)
- [apps/mobile/src/features/chat/data.ts:40](../../../apps/mobile/src/features/chat/data.ts#L40)
- [apps/mobile/src/features/chat/inbox.ts:20](../../../apps/mobile/src/features/chat/inbox.ts#L20)

Representative application query (variables belong to the feature shown in the source link):

```ts
client.from("conversations").select("id").eq("task_id", id)
```

## OP-051 — insert direct_messages

**POST `/rest/v1/direct_messages`**

**Access:** Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.

### Inputs and behavior

Feature-specific JSON values plus the source filters. A permitted direct write is not a substitute for a workflow RPC.

### Result and recovery

SDK data/error. Returned rows depend on .select() and cardinality preferences; a bare mutation does not promise a complete resource.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/mobile/src/features/connections/chat.ts:59](../../../apps/mobile/src/features/connections/chat.ts#L59)

Representative application query (variables belong to the feature shown in the source link):

```ts
db.from('direct_messages').insert({ id: input.id, connection_id: input.connectionId, sender_id: input.owner,
    client_message_id: input.id, body, kind: input.attachment?.kind || 'text', attachment_path, attachment_mime: input.attachment?.mime || null })
```

## OP-052 — select direct_messages

**GET `/rest/v1/direct_messages`**

**Access:** Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.

### Inputs and behavior

Projection, filters, ordering, cardinality and pagination from the source query. Do not replace a constrained query with unbounded access.

### Result and recovery

Visible rows, with SDK single/maybeSingle changing cardinality and empty-result behavior. The selected columns in source define the projection.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/mobile/src/features/connections/chat.ts:15](../../../apps/mobile/src/features/connections/chat.ts#L15)
- [apps/mobile/src/features/connections/chat.ts:62](../../../apps/mobile/src/features/connections/chat.ts#L62)

Representative application query (variables belong to the feature shown in the source link):

```ts
requireSupabase().from('direct_messages')
    .select('id,connection_id,sender_id,body,kind,attachment_path,attachment_mime,created_at')
    .eq('connection_id', connectionId).order('created_at', { ascending: false }).order('id', { ascending: false }).limit(200)
```

## OP-053 — insert hero_connections

**POST `/rest/v1/hero_connections`**

**Access:** Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.

### Inputs and behavior

Feature-specific JSON values plus the source filters. A permitted direct write is not a substitute for a workflow RPC.

### Result and recovery

SDK data/error. Returned rows depend on .select() and cardinality preferences; a bare mutation does not promise a complete resource.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/mobile/src/features/connections/data.ts:54](../../../apps/mobile/src/features/connections/data.ts#L54)

Representative application query (variables belong to the feature shown in the source link):

```ts
client.from('hero_connections').insert({ customer_id: me.id, hero_id: heroId, requested_by: me.id, status: 'pending' })
```

## OP-054 — select hero_connections

**GET `/rest/v1/hero_connections`**

**Access:** Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.

### Inputs and behavior

Projection, filters, ordering, cardinality and pagination from the source query. Do not replace a constrained query with unbounded access.

### Result and recovery

Visible rows, with SDK single/maybeSingle changing cardinality and empty-result behavior. The selected columns in source define the projection.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/mobile/src/features/chat/inbox.ts:17](../../../apps/mobile/src/features/chat/inbox.ts#L17)
- [apps/mobile/src/features/connections/data.ts:30](../../../apps/mobile/src/features/connections/data.ts#L30)
- [apps/mobile/src/features/connections/data.ts:76](../../../apps/mobile/src/features/connections/data.ts#L76)

Representative application query (variables belong to the feature shown in the source link):

```ts
db.from('hero_connections').select('id,customer_id,hero_id,status,created_at,direct_messages(body,kind,created_at)')
      .eq(role === 'hero' ? 'hero_id' : 'customer_id', me.id).in('status', ['pending', 'accepted'])
      .order('created_at', { referencedTable: 'direct_messages', ascending: false }).limit(1, { referencedTable: 'direct_messages' }).order('created_at', { ascending: false }).limit(100)
```

## OP-055 — update hero_connections

**PATCH `/rest/v1/hero_connections`**

**Access:** Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.

### Inputs and behavior

Feature-specific JSON values plus the source filters. A permitted direct write is not a substitute for a workflow RPC.

### Result and recovery

SDK data/error. Returned rows depend on .select() and cardinality preferences; a bare mutation does not promise a complete resource.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/mobile/src/features/connections/cancel.ts:7](../../../apps/mobile/src/features/connections/cancel.ts#L7)
- [apps/mobile/src/features/connections/data.ts:60](../../../apps/mobile/src/features/connections/data.ts#L60)
- [apps/mobile/src/features/connections/data.ts:67](../../../apps/mobile/src/features/connections/data.ts#L67)

Representative application query (variables belong to the feature shown in the source link):

```ts
requireSupabase().from('hero_connections').update({ status: 'declined' })
    .eq('id', connection.id).eq('customer_id', me.id).eq('status', 'pending').select('id')
```

## OP-056 — insert hero_locations

**POST `/rest/v1/hero_locations`**

**Access:** Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.

### Inputs and behavior

Feature-specific JSON values plus the source filters. A permitted direct write is not a substitute for a workflow RPC.

### Result and recovery

SDK data/error. Returned rows depend on .select() and cardinality preferences; a bare mutation does not promise a complete resource.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/mobile/src/features/hero/screens/LiveTasks.tsx:213](../../../apps/mobile/src/features/hero/screens/LiveTasks.tsx#L213)

Representative application query (variables belong to the feature shown in the source link):

```ts
requireSupabase().from('hero_locations').insert({ hero_id: liveHeroId, task_id: liveTaskId, latitude: position.coords.latitude, longitude: position.coords.longitude, accuracy_m: position.coords.accuracy, recorded_at: new Date(position.timestamp).toISOString() })
```

## OP-057 — select hero_locations

**GET `/rest/v1/hero_locations`**

**Access:** Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.

### Inputs and behavior

Projection, filters, ordering, cardinality and pagination from the source query. Do not replace a constrained query with unbounded access.

### Result and recovery

Visible rows, with SDK single/maybeSingle changing cardinality and empty-result behavior. The selected columns in source define the projection.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/mobile/app/(customer)/track.tsx:73](../../../apps/mobile/app/%28customer%29/track.tsx#L73)

Representative application query (variables belong to the feature shown in the source link):

```ts
client
              .from("hero_locations")
              .select("latitude,longitude,recorded_at")
              .eq("task_id", id)
              .order("recorded_at", { ascending: false })
              .limit(1)
```

## OP-058 — select hero_profiles

**GET `/rest/v1/hero_profiles`**

**Access:** Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.

### Inputs and behavior

Projection, filters, ordering, cardinality and pagination from the source query. Do not replace a constrained query with unbounded access.

### Result and recovery

Visible rows, with SDK single/maybeSingle changing cardinality and empty-result behavior. The selected columns in source define the projection.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/mobile/app/(customer)/quotes.tsx:33](../../../apps/mobile/app/%28customer%29/quotes.tsx#L33)
- [apps/mobile/app/onboarding/complete-profile.tsx:36](../../../apps/mobile/app/onboarding/complete-profile.tsx#L36)
- [apps/mobile/src/features/chat/data.ts:64](../../../apps/mobile/src/features/chat/data.ts#L64)
- [apps/mobile/src/features/connections/data.ts:40](../../../apps/mobile/src/features/connections/data.ts#L40)
- [apps/mobile/src/features/connections/data.ts:51](../../../apps/mobile/src/features/connections/data.ts#L51)
- [apps/mobile/src/features/hero/live.ts:64](../../../apps/mobile/src/features/hero/live.ts#L64)
- [apps/mobile/src/lib/auth.ts:27](../../../apps/mobile/src/lib/auth.ts#L27)

Representative application query (variables belong to the feature shown in the source link):

```ts
client.from('hero_profiles').select('user_id,verification_badge,rating_average,rating_count,completed_tasks,bio').in('user_id', heroIds)
```

## OP-059 — update hero_profiles

**PATCH `/rest/v1/hero_profiles`**

**Access:** Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.

### Inputs and behavior

Feature-specific JSON values plus the source filters. A permitted direct write is not a substitute for a workflow RPC.

### Result and recovery

SDK data/error. Returned rows depend on .select() and cardinality preferences; a bare mutation does not promise a complete resource.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/mobile/src/features/hero/live.ts:74](../../../apps/mobile/src/features/hero/live.ts#L74)
- [apps/mobile/src/features/hero/live.ts:79](../../../apps/mobile/src/features/hero/live.ts#L79)

Representative application query (variables belong to the feature shown in the source link):

```ts
requireSupabase().from('hero_profiles').update({ is_online: value }).eq('user_id', profile.id).select('user_id').single()
```

## OP-060 — insert home_content

**POST `/rest/v1/home_content`**

**Access:** Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.

### Inputs and behavior

Feature-specific JSON values plus the source filters. A permitted direct write is not a substitute for a workflow RPC.

### Result and recovery

SDK data/error. Returned rows depend on .select() and cardinality preferences; a bare mutation does not promise a complete resource.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/admin/components/content-studio.tsx:202](../../../apps/admin/components/content-studio.tsx#L202)

Representative application query (variables belong to the feature shown in the source link):

```ts
getSupabase().from("home_content").insert({ ...payload, audience, kind, created_by: admin.id }).select("id").single()
```

## OP-061 — select home_content

**GET `/rest/v1/home_content`**

**Access:** Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.

### Inputs and behavior

Projection, filters, ordering, cardinality and pagination from the source query. Do not replace a constrained query with unbounded access.

### Result and recovery

Visible rows, with SDK single/maybeSingle changing cardinality and empty-result behavior. The selected columns in source define the projection.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/admin/components/content-studio.tsx:258](../../../apps/admin/components/content-studio.tsx#L258)
- [apps/mobile/src/features/content/HomeContent.tsx:34](../../../apps/mobile/src/features/content/HomeContent.tsx#L34)

Representative application query (variables belong to the feature shown in the source link):

```ts
getSupabase().from("home_content").select("*").order("audience").order("kind").order("sort_order")
```

## OP-062 — update home_content

**PATCH `/rest/v1/home_content`**

**Access:** Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.

### Inputs and behavior

Feature-specific JSON values plus the source filters. A permitted direct write is not a substitute for a workflow RPC.

### Result and recovery

SDK data/error. Returned rows depend on .select() and cardinality preferences; a bare mutation does not promise a complete resource.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/admin/components/content-studio.tsx:201](../../../apps/admin/components/content-studio.tsx#L201)

Representative application query (variables belong to the feature shown in the source link):

```ts
getSupabase().from("home_content").update(payload).eq("id", initial.id).select("id").single()
```

## OP-063 — insert messages

**POST `/rest/v1/messages`**

**Access:** Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.

### Inputs and behavior

Feature-specific JSON values plus the source filters. A permitted direct write is not a substitute for a workflow RPC.

### Result and recovery

SDK data/error. Returned rows depend on .select() and cardinality preferences; a bare mutation does not promise a complete resource.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/mobile/src/features/chat/data.ts:85](../../../apps/mobile/src/features/chat/data.ts#L85)

Representative application query (variables belong to the feature shown in the source link):

```ts
client.from('messages').insert({ conversation_id: input.conversationId, sender_id: owner, kind, body: body || null, attachment_path, client_message_id: input.id })
```

## OP-064 — select messages

**GET `/rest/v1/messages`**

**Access:** Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.

### Inputs and behavior

Projection, filters, ordering, cardinality and pagination from the source query. Do not replace a constrained query with unbounded access.

### Result and recovery

Visible rows, with SDK single/maybeSingle changing cardinality and empty-result behavior. The selected columns in source define the projection.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/mobile/src/features/chat/data.ts:50](../../../apps/mobile/src/features/chat/data.ts#L50)
- [apps/mobile/src/features/chat/data.ts:79](../../../apps/mobile/src/features/chat/data.ts#L79)

Representative application query (variables belong to the feature shown in the source link):

```ts
client.from('messages').select('id,sender_id,kind,body,attachment_path,created_at').eq('conversation_id', current.id).is('deleted_at', null).order('created_at', { ascending: false }).limit(200)
```

## OP-065 — select notifications

**GET `/rest/v1/notifications`**

**Access:** Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.

### Inputs and behavior

Projection, filters, ordering, cardinality and pagination from the source query. Do not replace a constrained query with unbounded access.

### Result and recovery

Visible rows, with SDK single/maybeSingle changing cardinality and empty-result behavior. The selected columns in source define the projection.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/mobile/src/features/hero/ops/notifications.ts:14](../../../apps/mobile/src/features/hero/ops/notifications.ts#L14)
- [apps/mobile/src/features/notifications/NotificationPanel.tsx:23](../../../apps/mobile/src/features/notifications/NotificationPanel.tsx#L23)
- [apps/mobile/src/features/notifications/NotificationPanel.tsx:32](../../../apps/mobile/src/features/notifications/NotificationPanel.tsx#L32)

Representative application query (variables belong to the feature shown in the source link):

```ts
requireSupabase().from('notifications')
    .select('id,title,body,data,created_at,read_at')
    .eq('user_id', userId)
    .eq('channel', 'in_app')
    .order('created_at', { ascending: false })
    .limit(30)
```

## OP-066 — update notifications

**PATCH `/rest/v1/notifications`**

**Access:** Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.

### Inputs and behavior

Feature-specific JSON values plus the source filters. A permitted direct write is not a substitute for a workflow RPC.

### Result and recovery

SDK data/error. Returned rows depend on .select() and cardinality preferences; a bare mutation does not promise a complete resource.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/mobile/src/features/hero/ops/notifications.ts:24](../../../apps/mobile/src/features/hero/ops/notifications.ts#L24)
- [apps/mobile/src/features/notifications/NotificationPanel.tsx:38](../../../apps/mobile/src/features/notifications/NotificationPanel.tsx#L38)

Representative application query (variables belong to the feature shown in the source link):

```ts
requireSupabase().from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('user_id', userId)
    .eq('id', id)
    .is('read_at', null)
```

## OP-067 — select offline_payment_claims

**GET `/rest/v1/offline_payment_claims`**

**Access:** Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.

### Inputs and behavior

Projection, filters, ordering, cardinality and pagination from the source query. Do not replace a constrained query with unbounded access.

### Result and recovery

Visible rows, with SDK single/maybeSingle changing cardinality and empty-result behavior. The selected columns in source define the projection.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/admin/components/offline-payments.tsx:66](../../../apps/admin/components/offline-payments.tsx#L66)

Representative application query (variables belong to the feature shown in the source link):

```ts
getSupabase().from("offline_payment_claims").select("*").in("task_id", taskIds).order("submitted_at", { ascending: false })
```

## OP-068 — select offline_payment_settings

**GET `/rest/v1/offline_payment_settings`**

**Access:** Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.

### Inputs and behavior

Projection, filters, ordering, cardinality and pagination from the source query. Do not replace a constrained query with unbounded access.

### Result and recovery

Visible rows, with SDK single/maybeSingle changing cardinality and empty-result behavior. The selected columns in source define the projection.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/admin/components/offline-payments.tsx:59](../../../apps/admin/components/offline-payments.tsx#L59)
- [apps/mobile/src/features/customer/draft.ts:32](../../../apps/mobile/src/features/customer/draft.ts#L32)
- [apps/mobile/src/features/customer/payment.ts:88](../../../apps/mobile/src/features/customer/payment.ts#L88)

Representative application query (variables belong to the feature shown in the source link):

```ts
getSupabase().from("offline_payment_settings").select("is_active,instructions,payment_link,upi_vpa,upi_payee,upi_qr_path,version,updated_at").eq("id", 1).single()
```

## OP-069 — select payments

**GET `/rest/v1/payments`**

**Access:** Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.

### Inputs and behavior

Projection, filters, ordering, cardinality and pagination from the source query. Do not replace a constrained query with unbounded access.

### Result and recovery

Visible rows, with SDK single/maybeSingle changing cardinality and empty-result behavior. The selected columns in source define the projection.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/admin/components/offline-payments.tsx:67](../../../apps/admin/components/offline-payments.tsx#L67)
- [apps/mobile/src/features/customer/payment.ts:71](../../../apps/mobile/src/features/customer/payment.ts#L71)
- [apps/mobile/src/features/hero/live.ts:87](../../../apps/mobile/src/features/hero/live.ts#L87)
- [apps/mobile/src/features/hero/live.ts:98](../../../apps/mobile/src/features/hero/live.ts#L98)

Representative application query (variables belong to the feature shown in the source link):

```ts
getSupabase().from("payments").select("id,task_id,status,provider,provider_reference,amount_paise,captured_paise,provider_payload,captured_at,created_at")
            .in("task_id", taskIds).eq("status", "captured")
```

## OP-070 — select payouts

**GET `/rest/v1/payouts`**

**Access:** Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.

### Inputs and behavior

Projection, filters, ordering, cardinality and pagination from the source query. Do not replace a constrained query with unbounded access.

### Result and recovery

Visible rows, with SDK single/maybeSingle changing cardinality and empty-result behavior. The selected columns in source define the projection.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/mobile/src/features/hero/live.ts:169](../../../apps/mobile/src/features/hero/live.ts#L169)

Representative application query (variables belong to the feature shown in the source link):

```ts
client.from('payouts').select('id,wallet_id,amount_paise,status,requested_at,processed_at').eq('hero_id', id).order('requested_at', { ascending: false }).limit(50)
```

## OP-071 — select profiles

**GET `/rest/v1/profiles`**

**Access:** Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.

### Inputs and behavior

Projection, filters, ordering, cardinality and pagination from the source query. Do not replace a constrained query with unbounded access.

### Result and recovery

Visible rows, with SDK single/maybeSingle changing cardinality and empty-result behavior. The selected columns in source define the projection.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/admin/app/api/firebase/session/route.ts:83](../../../apps/admin/app/api/firebase/session/route.ts#L83)
- [apps/admin/lib/supabase.ts:26](../../../apps/admin/lib/supabase.ts#L26)
- [apps/mobile/app/(customer)/home.tsx:17](../../../apps/mobile/app/%28customer%29/home.tsx#L17)
- [apps/mobile/app/(customer)/quotes.tsx:32](../../../apps/mobile/app/%28customer%29/quotes.tsx#L32)
- [apps/mobile/app/(customer)/track.tsx:84](../../../apps/mobile/app/%28customer%29/track.tsx#L84)
- [apps/mobile/app/account.tsx:53](../../../apps/mobile/app/account.tsx#L53)
- [apps/mobile/app/hero/business.tsx:29](../../../apps/mobile/app/hero/business.tsx#L29)
- [apps/mobile/src/features/analytics/data.ts:10](../../../apps/mobile/src/features/analytics/data.ts#L10)
- [apps/mobile/src/features/calls/IncomingCalls.tsx:30](../../../apps/mobile/src/features/calls/IncomingCalls.tsx#L30)
- [apps/mobile/src/features/chat/data.ts:21](../../../apps/mobile/src/features/chat/data.ts#L21)
- [apps/mobile/src/features/chat/data.ts:63](../../../apps/mobile/src/features/chat/data.ts#L63)
- [apps/mobile/src/features/chat/inbox.ts:27](../../../apps/mobile/src/features/chat/inbox.ts#L27)
- [apps/mobile/src/features/connections/data.ts:21](../../../apps/mobile/src/features/connections/data.ts#L21)
- [apps/mobile/src/features/connections/data.ts:32](../../../apps/mobile/src/features/connections/data.ts#L32)
- [apps/mobile/src/features/connections/data.ts:42](../../../apps/mobile/src/features/connections/data.ts#L42)
- [apps/mobile/src/features/connections/data.ts:52](../../../apps/mobile/src/features/connections/data.ts#L52)
- [apps/mobile/src/features/connections/data.ts:79](../../../apps/mobile/src/features/connections/data.ts#L79)
- [apps/mobile/src/features/hero/live.ts:63](../../../apps/mobile/src/features/hero/live.ts#L63)
- [apps/mobile/src/features/profile/photoStorage.ts:24](../../../apps/mobile/src/features/profile/photoStorage.ts#L24)
- [apps/mobile/src/lib/auth.ts:18](../../../apps/mobile/src/lib/auth.ts#L18)

Representative application query (variables belong to the feature shown in the source link):

```ts
admin.from('profiles').select('id,role,status,deleted_at').eq('id', userId).single()
```

## OP-072 — update profiles

**PATCH `/rest/v1/profiles`**

**Access:** Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.

### Inputs and behavior

Feature-specific JSON values plus the source filters. A permitted direct write is not a substitute for a workflow RPC.

### Result and recovery

SDK data/error. Returned rows depend on .select() and cardinality preferences; a bare mutation does not promise a complete resource.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/admin/app/api/firebase/session/route.ts:89](../../../apps/admin/app/api/firebase/session/route.ts#L89)
- [apps/mobile/app/account.tsx:98](../../../apps/mobile/app/account.tsx#L98)
- [apps/mobile/app/onboarding/complete-profile.tsx:58](../../../apps/mobile/app/onboarding/complete-profile.tsx#L58)
- [apps/mobile/src/features/profile/photoStorage.ts:28](../../../apps/mobile/src/features/profile/photoStorage.ts#L28)

Representative application query (variables belong to the feature shown in the source link):

```ts
admin.from('profiles').update({ phone: login.phone }).eq('id', userId)
```

## OP-073 — insert quote_media

**POST `/rest/v1/quote_media`**

**Access:** Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.

### Inputs and behavior

Feature-specific JSON values plus the source filters. A permitted direct write is not a substitute for a workflow RPC.

### Result and recovery

SDK data/error. Returned rows depend on .select() and cardinality preferences; a bare mutation does not promise a complete resource.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/mobile/src/features/hero/quoteMedia/index.tsx:81](../../../apps/mobile/src/features/hero/quoteMedia/index.tsx#L81)

Representative application query (variables belong to the feature shown in the source link):

```ts
client.from('quote_media').insert({ id: mediaId, quote_id: quoteId, uploaded_by: uploadedBy, storage_path: path, mime_type: mime, size_bytes: bytes.byteLength })
```

## OP-074 — select quote_media

**GET `/rest/v1/quote_media`**

**Access:** Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.

### Inputs and behavior

Projection, filters, ordering, cardinality and pagination from the source query. Do not replace a constrained query with unbounded access.

### Result and recovery

Visible rows, with SDK single/maybeSingle changing cardinality and empty-result behavior. The selected columns in source define the projection.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/mobile/src/features/hero/quoteMedia/index.tsx:46](../../../apps/mobile/src/features/hero/quoteMedia/index.tsx#L46)
- [apps/mobile/src/features/hero/quoteMedia/index.tsx:68](../../../apps/mobile/src/features/hero/quoteMedia/index.tsx#L68)
- [apps/mobile/src/features/hero/quoteMedia/index.tsx:84](../../../apps/mobile/src/features/hero/quoteMedia/index.tsx#L84)

Representative application query (variables belong to the feature shown in the source link):

```ts
requireSupabase().from('quote_media').select('id,quote_id,storage_path,mime_type,size_bytes').in('quote_id', quoteIds)
```

## OP-075 — insert service_provider_profiles

**POST `/rest/v1/service_provider_profiles`**

**Access:** Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.

### Inputs and behavior

Feature-specific JSON values plus the source filters. A permitted direct write is not a substitute for a workflow RPC.

### Result and recovery

SDK data/error. Returned rows depend on .select() and cardinality preferences; a bare mutation does not promise a complete resource.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/mobile/app/hero/business.tsx:40](../../../apps/mobile/app/hero/business.tsx#L40)

Representative application query (variables belong to the feature shown in the source link):

```ts
requireSupabase().from('service_provider_profiles').insert({ owner_id: identity.data.user.id, category_id: selected, business_name: name.trim(), short_description: description.trim(), details: { description: details.trim() }, starting_price_paise: amount === null ? null : Math.round(amount * 100), service_areas: areas.split(',').map(s => s.trim()).filter(Boolean), languages: languages.split(',').map(s => s.trim()).filter(Boolean), review_status: 'submitted', submitted_at: new Date().toISOString() }).select('id')
```

## OP-076 — select service_provider_profiles

**GET `/rest/v1/service_provider_profiles`**

**Access:** Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.

### Inputs and behavior

Projection, filters, ordering, cardinality and pagination from the source query. Do not replace a constrained query with unbounded access.

### Result and recovery

Visible rows, with SDK single/maybeSingle changing cardinality and empty-result behavior. The selected columns in source define the projection.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/mobile/app/hero/business.tsx:24](../../../apps/mobile/app/hero/business.tsx#L24)
- [apps/mobile/src/features/customer/providers.ts:19](../../../apps/mobile/src/features/customer/providers.ts#L19)

Representative application query (variables belong to the feature shown in the source link):

```ts
requireSupabase().from('service_provider_profiles').select('id,business_name,review_status,review_notes').eq('owner_id', await userId()).order('created_at', { ascending: false })
```

## OP-077 — insert support_tickets

**POST `/rest/v1/support_tickets`**

**Access:** Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.

### Inputs and behavior

Feature-specific JSON values plus the source filters. A permitted direct write is not a substitute for a workflow RPC.

### Result and recovery

SDK data/error. Returned rows depend on .select() and cardinality preferences; a bare mutation does not promise a complete resource.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/mobile/app/(customer)/support.tsx:30](../../../apps/mobile/app/%28customer%29/support.tsx#L30)
- [apps/mobile/src/features/hero/live.ts:157](../../../apps/mobile/src/features/hero/live.ts#L157)

Representative application query (variables belong to the feature shown in the source link):

```ts
requireSupabase().from('support_tickets').insert({ requester_id: await userId(), task_id: linked?.id || null, category: category.toLowerCase(), subject: subject.trim(), description: description.trim(), priority: category === 'Safety' ? 1 : 2 }).select('id')
```

## OP-078 — select support_tickets

**GET `/rest/v1/support_tickets`**

**Access:** Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.

### Inputs and behavior

Projection, filters, ordering, cardinality and pagination from the source query. Do not replace a constrained query with unbounded access.

### Result and recovery

Visible rows, with SDK single/maybeSingle changing cardinality and empty-result behavior. The selected columns in source define the projection.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/admin/components/admin-dashboard.tsx:243](../../../apps/admin/components/admin-dashboard.tsx#L243)
- [apps/mobile/app/(customer)/support.tsx:20](../../../apps/mobile/app/%28customer%29/support.tsx#L20)
- [apps/mobile/src/features/hero/live.ts:151](../../../apps/mobile/src/features/hero/live.ts#L151)

Representative application query (variables belong to the feature shown in the source link):

```ts
getSupabase().from("support_tickets")
          .select("id,description,created_at").eq("requester_id", heroId).eq("category", "kyc")
          .order("created_at", { ascending: false }).limit(30)
```

## OP-079 — select task_checklist_items

**GET `/rest/v1/task_checklist_items`**

**Access:** Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.

### Inputs and behavior

Projection, filters, ordering, cardinality and pagination from the source query. Do not replace a constrained query with unbounded access.

### Result and recovery

Visible rows, with SDK single/maybeSingle changing cardinality and empty-result behavior. The selected columns in source define the projection.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/mobile/src/features/hero/screens/LiveAccount.tsx:113](../../../apps/mobile/src/features/hero/screens/LiveAccount.tsx#L113)

Representative application query (variables belong to the feature shown in the source link):

```ts
client.from('task_checklist_items').select('id,title,is_required,completed_at,proof_required,proof_kind').eq('task_id', taskId).order('sequence_no')
```

## OP-080 — select task_events

**GET `/rest/v1/task_events`**

**Access:** Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.

### Inputs and behavior

Projection, filters, ordering, cardinality and pagination from the source query. Do not replace a constrained query with unbounded access.

### Result and recovery

Visible rows, with SDK single/maybeSingle changing cardinality and empty-result behavior. The selected columns in source define the projection.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/mobile/app/(customer)/track.tsx:62](../../../apps/mobile/app/%28customer%29/track.tsx#L62)

Representative application query (variables belong to the feature shown in the source link):

```ts
client
              .from("task_events")
              .select("id,event_type,to_status,occurred_at")
              .eq("task_id", id)
              .order("occurred_at")
```

## OP-081 — select task_hero_work_notes

**GET `/rest/v1/task_hero_work_notes`**

**Access:** Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.

### Inputs and behavior

Projection, filters, ordering, cardinality and pagination from the source query. Do not replace a constrained query with unbounded access.

### Result and recovery

Visible rows, with SDK single/maybeSingle changing cardinality and empty-result behavior. The selected columns in source define the projection.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/admin/components/hero-work-notes.tsx:19](../../../apps/admin/components/hero-work-notes.tsx#L19)
- [apps/mobile/src/features/hero/work-notes/service.ts:5](../../../apps/mobile/src/features/hero/work-notes/service.ts#L5)

Representative application query (variables belong to the feature shown in the source link):

```ts
getSupabase().from("task_hero_work_notes")
          .select("body,updated_at").eq("task_id", taskId).maybeSingle()
```

## OP-082 — insert task_media

**POST `/rest/v1/task_media`**

**Access:** Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.

### Inputs and behavior

Feature-specific JSON values plus the source filters. A permitted direct write is not a substitute for a workflow RPC.

### Result and recovery

SDK data/error. Returned rows depend on .select() and cardinality preferences; a bare mutation does not promise a complete resource.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/mobile/src/features/customer/taskMedia.ts:169](../../../apps/mobile/src/features/customer/taskMedia.ts#L169)

Representative application query (variables belong to the feature shown in the source link):

```ts
client.from('task_media').insert({ id: media.id, task_id: taskId, uploaded_by: draft.owner, kind: media.kind, storage_path: path, mime_type: media.mimeType, size_bytes: media.sizeBytes })
```

## OP-083 — select task_media

**GET `/rest/v1/task_media`**

**Access:** Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.

### Inputs and behavior

Projection, filters, ordering, cardinality and pagination from the source query. Do not replace a constrained query with unbounded access.

### Result and recovery

Visible rows, with SDK single/maybeSingle changing cardinality and empty-result behavior. The selected columns in source define the projection.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/admin/components/task-brief.tsx:42](../../../apps/admin/components/task-brief.tsx#L42)
- [apps/mobile/src/features/customer/taskMedia.ts:145](../../../apps/mobile/src/features/customer/taskMedia.ts#L145)
- [apps/mobile/src/features/customer/TaskMediaCard.tsx:12](../../../apps/mobile/src/features/customer/TaskMediaCard.tsx#L12)
- [apps/mobile/src/features/hero/quoteMedia/index.tsx:36](../../../apps/mobile/src/features/hero/quoteMedia/index.tsx#L36)

Representative application query (variables belong to the feature shown in the source link):

```ts
db.from("task_media").select("id,kind,storage_path,mime_type").eq("task_id", taskId).order("created_at")
```

## OP-084 — insert task_proofs

**POST `/rest/v1/task_proofs`**

**Access:** Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.

### Inputs and behavior

Feature-specific JSON values plus the source filters. A permitted direct write is not a substitute for a workflow RPC.

### Result and recovery

SDK data/error. Returned rows depend on .select() and cardinality preferences; a bare mutation does not promise a complete resource.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/mobile/src/features/hero/screens/LiveAccount.tsx:129](../../../apps/mobile/src/features/hero/screens/LiveAccount.tsx#L129)

Representative application query (variables belong to the feature shown in the source link):

```ts
requireSupabase().from('task_proofs').insert({ id: proofId.current, task_id: taskId, submitted_by: state.data!.profile.id, kind, storage_path: document.path, note: note.trim() || null, captured_at: document.uploaded_at, metadata: { ...document, source: 'photo_library', timestamp_kind: 'upload_time' } })
```

## OP-085 — select task_proofs

**GET `/rest/v1/task_proofs`**

**Access:** Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.

### Inputs and behavior

Projection, filters, ordering, cardinality and pagination from the source query. Do not replace a constrained query with unbounded access.

### Result and recovery

Visible rows, with SDK single/maybeSingle changing cardinality and empty-result behavior. The selected columns in source define the projection.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/mobile/app/(customer)/track.tsx:99](../../../apps/mobile/app/%28customer%29/track.tsx#L99)
- [apps/mobile/src/features/hero/screens/LiveAccount.tsx:112](../../../apps/mobile/src/features/hero/screens/LiveAccount.tsx#L112)

Representative application query (variables belong to the feature shown in the source link):

```ts
client
              .from("task_proofs")
              .select("id,kind,note,storage_path")
              .eq("task_id", id)
              .order("created_at")
```

## OP-086 — insert task_quotes

**POST `/rest/v1/task_quotes`**

**Access:** Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.

### Inputs and behavior

Feature-specific JSON values plus the source filters. A permitted direct write is not a substitute for a workflow RPC.

### Result and recovery

SDK data/error. Returned rows depend on .select() and cardinality preferences; a bare mutation does not promise a complete resource.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/mobile/app/hero/quote.tsx:71](../../../apps/mobile/app/hero/quote.tsx#L71)

Representative application query (variables belong to the feature shown in the source link):

```ts
requireSupabase().from('task_quotes').insert({ task_id: taskId, hero_id: currentHeroId, status: 'pending', amount_paise: paise, eta_minutes: etaMinutes, duration_minutes: durationMinutes, message: message.trim() || null, expires_at: new Date(expiresAt).toISOString() }).select('id').single()
```

## OP-087 — select task_quotes

**GET `/rest/v1/task_quotes`**

**Access:** Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.

### Inputs and behavior

Projection, filters, ordering, cardinality and pagination from the source query. Do not replace a constrained query with unbounded access.

### Result and recovery

Visible rows, with SDK single/maybeSingle changing cardinality and empty-result behavior. The selected columns in source define the projection.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/mobile/app/(customer)/quotes.tsx:28](../../../apps/mobile/app/%28customer%29/quotes.tsx#L28)
- [apps/mobile/app/(customer)/track.tsx:107](../../../apps/mobile/app/%28customer%29/track.tsx#L107)
- [apps/mobile/app/hero/quote.tsx:33](../../../apps/mobile/app/hero/quote.tsx#L33)

Representative application query (variables belong to the feature shown in the source link):

```ts
client.from('task_quotes').select('id,task_id,hero_id,status,amount_paise,eta_minutes,duration_minutes,message,expires_at,created_at').eq('task_id', task.id).order('amount_paise')
```

## OP-088 — insert task_stops

**POST `/rest/v1/task_stops`**

**Access:** Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.

### Inputs and behavior

Feature-specific JSON values plus the source filters. A permitted direct write is not a substitute for a workflow RPC.

### Result and recovery

SDK data/error. Returned rows depend on .select() and cardinality preferences; a bare mutation does not promise a complete resource.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/mobile/src/features/customer/draft.ts:119](../../../apps/mobile/src/features/customer/draft.ts#L119)

Representative application query (variables belong to the feature shown in the source link):

```ts
client.from('task_stops').insert(stop).select('id')
```

## OP-089 — select task_stops

**GET `/rest/v1/task_stops`**

**Access:** Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.

### Inputs and behavior

Projection, filters, ordering, cardinality and pagination from the source query. Do not replace a constrained query with unbounded access.

### Result and recovery

Visible rows, with SDK single/maybeSingle changing cardinality and empty-result behavior. The selected columns in source define the projection.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/admin/components/mappls-admin-map.tsx:40](../../../apps/admin/components/mappls-admin-map.tsx#L40)
- [apps/mobile/src/features/customer/draft.ts:116](../../../apps/mobile/src/features/customer/draft.ts#L116)
- [apps/mobile/src/features/customer/draft.ts:123](../../../apps/mobile/src/features/customer/draft.ts#L123)
- [apps/mobile/src/features/hero/live.ts:96](../../../apps/mobile/src/features/hero/live.ts#L96)

Representative application query (variables belong to the feature shown in the source link):

```ts
getSupabase().from("task_stops")
          .select("id,sequence_no,kind,address_snapshot,latitude,longitude")
          .eq("task_id", taskId).order("sequence_no")
```

## OP-090 — insert tasks

**POST `/rest/v1/tasks`**

**Access:** Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.

### Inputs and behavior

Feature-specific JSON values plus the source filters. A permitted direct write is not a substitute for a workflow RPC.

### Result and recovery

SDK data/error. Returned rows depend on .select() and cardinality preferences; a bare mutation does not promise a complete resource.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/mobile/src/features/customer/draft.ts:83](../../../apps/mobile/src/features/customer/draft.ts#L83)

Representative application query (variables belong to the feature shown in the source link):

```ts
client.from('tasks').insert({ customer_id: owner, category_id: draft.categoryId, title: draft.title, description: draft.description, ...(requirements ? { instructions: serializeHelperRequirements(requirements, draft.instructions), estimated_duration_minutes: durationMinutes } : draft.instructions !== undefined ? { instructions: draft.instructions } : {}), customer_budget_paise: draft.budgetPaise, ...(adminReview ? { pricing_status: 'collecting' } : {}), booking_mode: adminReview ? 'instant' : draft.bookingMode, timing: draft.timing, scheduled_for: draft.scheduledFor, payment_method: paymentMethod, status: 'draft', idempotency_key: draft.key }).select('*')
```

## OP-091 — select tasks

**GET `/rest/v1/tasks`**

**Access:** Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.

### Inputs and behavior

Projection, filters, ordering, cardinality and pagination from the source query. Do not replace a constrained query with unbounded access.

### Result and recovery

Visible rows, with SDK single/maybeSingle changing cardinality and empty-result behavior. The selected columns in source define the projection.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/admin/components/admin-dashboard.tsx:288](../../../apps/admin/components/admin-dashboard.tsx#L288)
- [apps/admin/components/offline-payments.tsx:60](../../../apps/admin/components/offline-payments.tsx#L60)
- [apps/admin/lib/task-pricing.ts:31](../../../apps/admin/lib/task-pricing.ts#L31)
- [apps/mobile/app/(customer)/quotes.tsx:25](../../../apps/mobile/app/%28customer%29/quotes.tsx#L25)
- [apps/mobile/app/(customer)/track.tsx:45](../../../apps/mobile/app/%28customer%29/track.tsx#L45)
- [apps/mobile/app/hero/quote.tsx:32](../../../apps/mobile/app/hero/quote.tsx#L32)
- [apps/mobile/src/features/analytics/data.ts:19](../../../apps/mobile/src/features/analytics/data.ts#L19)
- [apps/mobile/src/features/calls/CallScreen.tsx:187](../../../apps/mobile/src/features/calls/CallScreen.tsx#L187)
- [apps/mobile/src/features/chat/data.ts:43](../../../apps/mobile/src/features/chat/data.ts#L43)
- [apps/mobile/src/features/chat/inbox.ts:28](../../../apps/mobile/src/features/chat/inbox.ts#L28)
- [apps/mobile/src/features/customer/draft.ts:78](../../../apps/mobile/src/features/customer/draft.ts#L78)
- [apps/mobile/src/features/customer/draft.ts:87](../../../apps/mobile/src/features/customer/draft.ts#L87)
- [apps/mobile/src/features/customer/draft.ts:133](../../../apps/mobile/src/features/customer/draft.ts#L133)
- [apps/mobile/src/features/customer/draft.ts:144](../../../apps/mobile/src/features/customer/draft.ts#L144)
- [apps/mobile/src/features/customer/live.tsx:147](../../../apps/mobile/src/features/customer/live.tsx#L147)
- [apps/mobile/src/features/customer/payment.ts:78](../../../apps/mobile/src/features/customer/payment.ts#L78)
- [apps/mobile/src/features/hero/live.ts:84](../../../apps/mobile/src/features/hero/live.ts#L84)
- [apps/mobile/src/features/hero/live.ts:93](../../../apps/mobile/src/features/hero/live.ts#L93)
- [apps/mobile/src/features/hero/live.ts:127](../../../apps/mobile/src/features/hero/live.ts#L127)
- [apps/mobile/src/lib/taskService.ts:15](../../../apps/mobile/src/lib/taskService.ts#L15)

Representative application query (variables belong to the feature shown in the source link):

```ts
getSupabase().from("tasks").select("id,task_number,title,status,approval_status,approval_requested_at,pricing_status,customer_budget_paise,created_at").order("created_at", { ascending: false }).limit(6)
```

## OP-092 — select wallet_balances

**GET `/rest/v1/wallet_balances`**

**Access:** Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.

### Inputs and behavior

Projection, filters, ordering, cardinality and pagination from the source query. Do not replace a constrained query with unbounded access.

### Result and recovery

Visible rows, with SDK single/maybeSingle changing cardinality and empty-result behavior. The selected columns in source define the projection.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/mobile/app/(customer)/wallet.tsx:23](../../../apps/mobile/app/%28customer%29/wallet.tsx#L23)
- [apps/mobile/src/features/hero/live.ts:167](../../../apps/mobile/src/features/hero/live.ts#L167)

Representative application query (variables belong to the feature shown in the source link):

```ts
client.from('wallet_balances').select('bucket,balance_paise').in('wallet_id', ids)
```

## OP-093 — select wallet_ledger

**GET `/rest/v1/wallet_ledger`**

**Access:** Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.

### Inputs and behavior

Projection, filters, ordering, cardinality and pagination from the source query. Do not replace a constrained query with unbounded access.

### Result and recovery

Visible rows, with SDK single/maybeSingle changing cardinality and empty-result behavior. The selected columns in source define the projection.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/mobile/app/(customer)/wallet.tsx:24](../../../apps/mobile/app/%28customer%29/wallet.tsx#L24)
- [apps/mobile/src/features/hero/live.ts:168](../../../apps/mobile/src/features/hero/live.ts#L168)

Representative application query (variables belong to the feature shown in the source link):

```ts
client.from('wallet_ledger').select('id,bucket,direction,reason,amount_paise,description,created_at').in('wallet_id', ids).order('created_at', { ascending: false }).limit(50)
```

## OP-094 — select wallets

**GET `/rest/v1/wallets`**

**Access:** Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.

### Inputs and behavior

Projection, filters, ordering, cardinality and pagination from the source query. Do not replace a constrained query with unbounded access.

### Result and recovery

Visible rows, with SDK single/maybeSingle changing cardinality and empty-result behavior. The selected columns in source define the projection.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/mobile/app/(customer)/wallet.tsx:18](../../../apps/mobile/app/%28customer%29/wallet.tsx#L18)
- [apps/mobile/src/features/hero/live.ts:163](../../../apps/mobile/src/features/hero/live.ts#L163)

Representative application query (variables belong to the feature shown in the source link):

```ts
client.from('wallets')
    .select('id,currency').eq('user_id', await userId()).eq('currency', 'INR')
```

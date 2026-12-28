# OP-095: Supabase Auth getUser

**GET `/auth/v1/user`**

[Resource guide index](README.md) · [120-operation catalog](../operations/README.md) · [Authentication](../authentication.md) · [Recovery](../errors-and-retries.md)

## Responsibility

This is the managed Supabase Auth operation invoked by the observed application flow. Auth identity, Taskro audience/profile status and admin membership remain distinct.

## Service boundary

Base: the configured project Auth service. Prefer the existing SDK integration and redirect/session handling rather than constructing a competing token cache. Inspect the exact call site before using password or verification flows.

## Access and prerequisites

Use the current SDK session or exact verification exchange permitted by the caller; never use service credentials in a client.

1. Confirm the intended project, active account/audience and current session.
2. Load current ownership, relationship, membership and resource state required by this feature.
3. Preserve server grants, RLS and Storage policies; a UI control or visible ID is not a permission grant.
4. Use isolated fixtures for testing rather than production customer records.

## Inputs and wire behavior

Current access token; the SDK resolves the configured session unless a token is explicitly supplied.

| Observation | Input / modifier | Value or source expression |
| --- | --- | --- |
| SDK argument | ` getUser[0] ` | ` bearer ` |
| Session-derived input | ` getUser ` | ` Current configured SDK session ` |

These are expressions observed across the linked call sites, not a universal required-field schema. Some rows describe different callers or conditional branches. Variables/spreads must be resolved in their owning feature; SQL and provider validation can impose additional constraints. Do not combine every listed predicate or body field into an invented request.

## Response expectations

SDK data.user or an authentication error; validate active Taskro profile separately.

A successful Auth response is not evidence of an active Taskro profile or administrative membership. Signup confirmation, recovery redirect and session state depend on project configuration. Keep tokens/passwords out of logs and public examples.

## Failure and retry handling

- Authentication failure: refresh or reauthenticate through the supported app flow; preserve audience boundaries.
- Permission denial: inspect the intended relationship and current policy. Do not retry using a privileged key in the client.
- Validation/state failure: correct the request or reload the authoritative record; unchanged retries are not a repair.
- Transient read failure: use bounded backoff and a visible retry state. Do not replace unavailable data with fabricated values.
- Partial success: distinguish provider/Storage success from successful application metadata and subsequent workflow transitions.

## Source walkthroughs

### Call site 1

[apps/admin/app/api/firebase/session/route.ts:61](../../../apps/admin/app/api/firebase/session/route.ts#L61)

```ts
client.auth.getUser(bearer)
```

### Call site 2

[apps/admin/lib/supabase.ts:21](../../../apps/admin/lib/supabase.ts#L21)

```ts
db.auth.getUser()
```

### Call site 3

[apps/mobile/app/account.tsx:49](../../../apps/mobile/app/account.tsx#L49)

```ts
client.auth.getUser()
```

### Call site 4

[apps/mobile/app/account.tsx:81](../../../apps/mobile/app/account.tsx#L81)

```ts
client.auth.getUser()
```

### Call site 5

[apps/mobile/app/hero/business.tsx:27](../../../apps/mobile/app/hero/business.tsx#L27)

```ts
requireSupabase().auth.getUser()
```

### Call site 6

[apps/mobile/app/onboarding/complete-profile.tsx:55](../../../apps/mobile/app/onboarding/complete-profile.tsx#L55)

```ts
client.auth.getUser()
```

### Call site 7

[apps/mobile/src/features/analytics/data.ts:6](../../../apps/mobile/src/features/analytics/data.ts#L6)

```ts
client.auth.getUser()
```

### Call site 8

[apps/mobile/src/features/calls/CallScreen.tsx:147](../../../apps/mobile/src/features/calls/CallScreen.tsx#L147)

```ts
client.auth.getUser()
```

### Call site 9

[apps/mobile/src/features/chat/attachments.ts:45](../../../apps/mobile/src/features/chat/attachments.ts#L45)

```ts
requireSupabase().auth.getUser()
```

### Call site 10

[apps/mobile/src/features/chat/data.ts:19](../../../apps/mobile/src/features/chat/data.ts#L19)

```ts
client.auth.getUser()
```

### Call site 11

[apps/mobile/src/features/connections/chat.ts:40](../../../apps/mobile/src/features/connections/chat.ts#L40)

```ts
db.auth.getUser()
```

### Call site 12

[apps/mobile/src/features/connections/data.ts:18](../../../apps/mobile/src/features/connections/data.ts#L18)

```ts
client.auth.getUser()
```

### Call site 13

[apps/mobile/src/features/customer/live.tsx:69](../../../apps/mobile/src/features/customer/live.tsx#L69)

```ts
requireSupabase().auth.getUser()
```

### Call site 14

[apps/mobile/src/features/hero/live.ts:53](../../../apps/mobile/src/features/hero/live.ts#L53)

```ts
client.auth.getUser()
```

### Call site 15

[apps/mobile/src/features/profile/photoStorage.ts:15](../../../apps/mobile/src/features/profile/photoStorage.ts#L15)

```ts
db.auth.getUser()
```

### Call site 16

[apps/mobile/src/lib/auth.ts:184](../../../apps/mobile/src/lib/auth.ts#L184)

```ts
requireSupabase().auth.getUser()
```

### Call site 17

[apps/mobile/src/lib/taskService.ts:11](../../../apps/mobile/src/lib/taskService.ts#L11)

```ts
supabase.auth.getUser()
```

The excerpts use feature-owned variables and session context. They are not standalone runnable requests or supplied login credentials. Follow the source link for preceding validation and subsequent result checks.

## Suggested acceptance checks

- Positive case: use a legitimate fixture and actor for `Supabase Auth getUser`; verify the authorized result.
- Isolation case: repeat using an unrelated account and inspect the expected denial or restricted visibility.
- Lifecycle case: test stale/removed/blocked/unpublished state as applicable to this resource.
- Recovery case: simulate a failed response or reconnect, then reload authoritative state.
- Data handling: verify no secret, private evidence, exact customer location or session material enters public logs.

These are suggested procedures, not a report that live provider/database acceptance has been performed.

## Related contracts

- [Managed-service contract](../authentication.md)
- [Response interpretation](../response-contracts.md)
- [Operational acceptance matrix](../../operations/acceptance-matrix.md)

Generated from `catalog.json` and source-observed expressions by `node scripts/generate-resource-guides.mjs`. Edit source/metadata and regenerate; do not hand-edit this generated page.

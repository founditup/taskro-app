# OP-098: Supabase Auth signOut

**POST `/auth/v1/logout`**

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

Current session and SDK scope option. Local/global scope semantics differ.

| Observation | Input / modifier | Value or source expression |
| --- | --- | --- |
| Session-derived input | ` signOut ` | ` Current configured SDK session ` |
| SDK argument | ` signOut[0] ` | ` { scope: 'local' } ` |
| SDK argument | ` signOut[0] ` | ` { scope: 'global' } ` |

These are expressions observed across the linked call sites, not a universal required-field schema. Some rows describe different callers or conditional branches. Variables/spreads must be resolved in their owning feature; SQL and provider validation can impose additional constraints. Do not combine every listed predicate or body field into an invented request.

## Response expectations

SDK error/result and local session cleanup; verify navigation/cache cleanup for the app audience.

A successful Auth response is not evidence of an active Taskro profile or administrative membership. Signup confirmation, recovery redirect and session state depend on project configuration. Keep tokens/passwords out of logs and public examples.

## Failure and retry handling

- Authentication failure: refresh or reauthenticate through the supported app flow; preserve audience boundaries.
- Permission denial: inspect the intended relationship and current policy. Do not retry using a privileged key in the client.
- Validation/state failure: correct the request or reload the authoritative record; unchanged retries are not a repair.
- Timeout after a write: read current state before retrying. This operation has no inferred universal idempotency header.
- Partial success: distinguish provider/Storage success from successful application metadata and subsequent workflow transitions.

## Source walkthroughs

### Call site 1

[apps/admin/components/admin-dashboard.tsx:137](../../../apps/admin/components/admin-dashboard.tsx#L137)

```ts
getSupabase().auth.signOut()
```

### Call site 2

[apps/admin/components/admin-dashboard.tsx:148](../../../apps/admin/components/admin-dashboard.tsx#L148)

```ts
getSupabase().auth.signOut()
```

### Call site 3

[apps/mobile/src/features/firebase/social.web.ts:52](../../../apps/mobile/src/features/firebase/social.web.ts#L52)

```ts
client.auth.signOut({ scope: 'local' })
```

### Call site 4

[apps/mobile/src/lib/auth.ts:191](../../../apps/mobile/src/lib/auth.ts#L191)

```ts
requireSupabase().auth.signOut({ scope: 'local' })
```

### Call site 5

[apps/mobile/src/lib/auth.ts:220](../../../apps/mobile/src/lib/auth.ts#L220)

```ts
client.auth.signOut({ scope: 'global' })
```

### Call site 6

[apps/mobile/src/lib/auth.ts:221](../../../apps/mobile/src/lib/auth.ts#L221)

```ts
client.auth.signOut({ scope: 'local' })
```

### Call site 7

[apps/mobile/src/lib/auth.ts:229](../../../apps/mobile/src/lib/auth.ts#L229)

```ts
requireSupabase().auth.signOut({ scope: 'local' })
```

### Call site 8

[apps/mobile/src/lib/auth.ts:266](../../../apps/mobile/src/lib/auth.ts#L266)

```ts
requireSupabase().auth.signOut({ scope: 'local' })
```

The excerpts use feature-owned variables and session context. They are not standalone runnable requests or supplied login credentials. Follow the source link for preceding validation and subsequent result checks.

## Suggested acceptance checks

- Positive case: use a legitimate fixture and actor for `Supabase Auth signOut`; verify the authorized result.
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

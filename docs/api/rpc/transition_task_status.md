# POST /rpc/transition_task_status

Request a permitted actor-aware task transition with optimistic version checking and any transition-specific payload. The status enum is not a list of transitions available to every caller.

[API handbook](../README.md) · [RPC catalog](README.md) · [Authentication](../authentication.md) · [Errors and retries](../errors-and-retries.md)

## Transport and access

- Base: your configured Supabase project URL, followed by `/rest/v1`.
- Method/content type: `POST`, `application/json`.
- Headers: `apikey: <SUPABASE_PUBLISHABLE_KEY>` and `Authorization: Bearer <USER_ACCESS_TOKEN>`.
- Use a current session belonging to the intended actor. Grants, profile/membership checks, task state, called helpers, and RLS still apply.
- Examples are shape-only, synthetic, and not executed. Replace IDs, versions, state/payload, object paths, and enum choices using authorized current records; they are not valid workflow fixtures.

## Signature 1: `public.transition_task_status(uuid,public.task_status,integer,jsonb)`

| Argument | SQL type | Key required | SQL default when omitted | Meaning | Allowed enum values |
| --- | --- | --- | --- | --- | --- |
| `p_task_id` | `uuid` | Yes | None | Existing task ID visible to and actionable by the caller. | Not declared in schema; inspect guards |
| `p_to` | `public.task_status` | Yes | None | Requested task status; actor, current state, version and prerequisites determine validity. | `draft`, `payment_pending`, `requested`, `finding_hero`, `assigned`, `accepted`, `en_route`, `arrived`, `started`, `in_progress`, `proof_submitted`, `awaiting_confirmation`, `completed`, `payment_released`, `rated`, `cancelled`, `expired`, `failed`, `disputed`, `refund_pending`, `refunded` |
| `p_expected_version` | `integer` | Yes | None | Current version of the exact resource being changed; task, work-note, room and settings counters differ. | Not declared in schema; inspect guards |
| `p_payload` | `jsonb` | No | `'{}'::jsonb` | Transition-specific JSON; an empty object is not valid for every target status. | Not declared in schema; inspect guards |

Required means JSON key presence. SQL-typed nullable schemas do not promise that null passes business guards. Omitted defaults and explicit null are different. `bigint` values require safe integer handling in JavaScript; financial `*_paise` values use paise, not display rupees.

### cURL request shape

```sh
curl --request POST "${SUPABASE_URL}/rest/v1/rpc/transition_task_status" \
  --header "apikey: ${SUPABASE_PUBLISHABLE_KEY}" \
  --header "Authorization: Bearer ${USER_ACCESS_TOKEN}" \
  --header 'Content-Type: application/json' \
  --data '{"p_task_id":"11111111-1111-4111-8111-111111111111","p_to":"in_progress","p_expected_version":1}'
```

### Supabase JavaScript request shape

```js
const args = {
  "p_task_id": "11111111-1111-4111-8111-111111111111",
  "p_to": "in_progress",
  "p_expected_version": 1
};
const { data, error } = await supabase.rpc('transition_task_status', args);
if (error) {
  // Handle authorization, validation, conflict, or transport failure.
  // Reload authoritative state before retrying an ambiguous mutation.
  throw error;
}
// Inspect the documented business result; HTTP success alone is insufficient.
```

Optional defaulted arguments are omitted from these minimal examples. Arbitrary JSON is shown as `{}` only to illustrate transport; use the feature-specific payload and validation. Synthetic completion code `000000`, when present, is never a valid issued code to try repeatedly.

### Return contract

[Response interpretation and client-consumed results](../response-contracts.md)

Declared SQL return: `public.tasks`.

The OpenAPI response schema is reproduced below. `x-unresolved` explicitly identifies composite/JSON fields that the source inventory does not infer; it is not an empty-object promise or a complete business-response contract.

```json
{
  "x-postgres-type": "public.tasks",
  "x-unresolved": "SQL composite/domain/record shape is unresolved; no JSON envelope or fields inferred.",
  "x-postgres-returns": "public.tasks"
}
```

Check the caller and latest SQL for scalar/object/array handling. A void result depends on PostgREST response preferences; do not unconditionally parse a task object. Completion/demo/access JSON can require inspecting feature-specific success/failure fields.

### Grant and guard evidence

| Effective EXECUTE observed in migrations | Value |
| --- | --- |
| `public` | No |
| `anon` | No |
| `authenticated` | Yes |
| `service_role` | Unknown |

Security: **definer**. SQL volatility: **volatile**. Neither grants nor volatility establish a stable public API promise.

Admin role references observed in the body: `any admin membership`. References can belong to alternative branches; absence does not mean unrestricted access.

**Concurrency:** includes `p_expected_version`. Load the resource’s current version, and refresh after conflict. Task and work-note versions are separate.

| Observed SQLSTATE | Observed exception message |
| --- | --- |
| `28000` | authentication required |
| `42501` | Use complete_task_with_code to verify the customer completion code |
| `P0002` | task not found |
| `40001` | task version conflict |
| `42501` | not a task participant |
| `22023` | transition % -> % not permitted for % |

These are source-observed exceptions, not an exhaustive error list or an inferred HTTP mapping. The gateway may reject credentials or overload resolution before SQL executes. Business failures may also be encoded in JSON results.

### Definition and usage

- [supabase/migrations/20260824000000_initial_taskro.sql:659](../../../supabase/migrations/20260824000000_initial_taskro.sql#L659) — create
- [supabase/migrations/20261005060000_task_completion_and_chat.sql:45](../../../supabase/migrations/20261005060000_task_completion_and_chat.sql#L45) — replace
- [supabase/migrations/20261226010000_task_completion_otp.sql:214](../../../supabase/migrations/20261226010000_task_completion_otp.sql#L214) — replace

## Application integration points

- [apps/admin/components/admin-dashboard.tsx:393](../../../apps/admin/components/admin-dashboard.tsx#L393) — direct
- [apps/mobile/app/(customer)/track.tsx:205](../../../apps/mobile/app/%28customer%29/track.tsx#L205) — direct
- [apps/mobile/src/features/customer/draft.ts:141](../../../apps/mobile/src/features/customer/draft.ts#L141) — direct
- [apps/mobile/src/features/hero/live.ts:145](../../../apps/mobile/src/features/hero/live.ts#L145) — direct

## Integration checks

1. Verify the intended project has the matching migrations and exposed schema.
2. Exercise the permitted actor and an unrelated/unauthorized actor in an isolated environment.
3. Verify stale versions, blocked/expired/state-ineligible records, and reload after an ambiguous response where applicable.
4. Validate the actual result before presenting success; do not infer assignment, receipt, completion, or payout from an unrelated field.

Generated by `node scripts/generate-api-guides.mjs`. Edit the source contracts or reviewed generator metadata, then regenerate. No live request, credential, or database access is performed.

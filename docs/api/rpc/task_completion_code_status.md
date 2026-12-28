# POST /rpc/task_completion_code_status

Read the task completion-code state without treating it as a code-issuance request or payout confirmation.

[API handbook](../README.md) · [RPC catalog](README.md) · [Authentication](../authentication.md) · [Errors and retries](../errors-and-retries.md)

## Transport and access

- Base: your configured Supabase project URL, followed by `/rest/v1`.
- Method/content type: `POST`, `application/json`.
- Headers: `apikey: <SUPABASE_PUBLISHABLE_KEY>` and `Authorization: Bearer <USER_ACCESS_TOKEN>`.
- Use a current session belonging to the intended actor. Grants, profile/membership checks, task state, called helpers, and RLS still apply.
- Examples are shape-only, synthetic, and not executed. Replace IDs, versions, state/payload, object paths, and enum choices using authorized current records; they are not valid workflow fixtures.

## Signature 1: `public.task_completion_code_status(uuid)`

| Argument | SQL type | Key required | SQL default when omitted | Meaning | Allowed enum values |
| --- | --- | --- | --- | --- | --- |
| `p_task_id` | `uuid` | Yes | None | Existing task ID visible to and actionable by the caller. | Not declared in schema; inspect guards |

Required means JSON key presence. SQL-typed nullable schemas do not promise that null passes business guards. Omitted defaults and explicit null are different. `bigint` values require safe integer handling in JavaScript; financial `*_paise` values use paise, not display rupees.

### cURL request shape

```sh
curl --request POST "${SUPABASE_URL}/rest/v1/rpc/task_completion_code_status" \
  --header "apikey: ${SUPABASE_PUBLISHABLE_KEY}" \
  --header "Authorization: Bearer ${USER_ACCESS_TOKEN}" \
  --header 'Content-Type: application/json' \
  --data '{"p_task_id":"11111111-1111-4111-8111-111111111111"}'
```

### Supabase JavaScript request shape

```js
const args = {
  "p_task_id": "11111111-1111-4111-8111-111111111111"
};
const { data, error } = await supabase.rpc('task_completion_code_status', args);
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

Declared SQL return: `jsonb`.

The OpenAPI response schema is reproduced below. `x-unresolved` explicitly identifies composite/JSON fields that the source inventory does not infer; it is not an empty-object promise or a complete business-response contract.

```json
{
  "x-postgres-type": "jsonb",
  "x-unresolved": "Arbitrary JSON; object keys and business response variants are not inferred.",
  "x-postgres-returns": "jsonb"
}
```

Check the caller and latest SQL for scalar/object/array handling. A void result depends on PostgREST response preferences; do not unconditionally parse a task object. Completion/demo/access JSON can require inspecting feature-specific success/failure fields.

### Grant and guard evidence

| Effective EXECUTE observed in migrations | Value |
| --- | --- |
| `public` | No |
| `anon` | No |
| `authenticated` | Yes |
| `service_role` | No |

Security: **definer**. SQL volatility: **stable**. Neither grants nor volatility establish a stable public API promise.

Admin role references observed in the body: none detected. References can belong to alternative branches; absence does not mean unrestricted access.

**Concurrency:** no `p_expected_version` argument is declared for this signature. This does not imply no locking, contention, expiry, or other state guards.

| Observed SQLSTATE | Observed exception message |
| --- | --- |
| `28000` | authentication required |
| `42501` | Task is unavailable |

These are source-observed exceptions, not an exhaustive error list or an inferred HTTP mapping. The gateway may reject credentials or overload resolution before SQL executes. Business failures may also be encoded in JSON results.

### Definition and usage

- [supabase/migrations/20261226010000_task_completion_otp.sql:174](../../../supabase/migrations/20261226010000_task_completion_otp.sql#L174) — create

## Application integration points

- [apps/mobile/src/data/completion.ts:41](../../../apps/mobile/src/data/completion.ts#L41) — local-wrapper

## Integration checks

1. Verify the intended project has the matching migrations and exposed schema.
2. Exercise the permitted actor and an unrelated/unauthorized actor in an isolated environment.
3. Verify stale versions, blocked/expired/state-ineligible records, and reload after an ambiguous response where applicable.
4. Validate the actual result before presenting success; do not infer assignment, receipt, completion, or payout from an unrelated field.

Generated by `node scripts/generate-api-guides.mjs`. Edit the source contracts or reviewed generator metadata, then regenerate. No live request, credential, or database access is performed.

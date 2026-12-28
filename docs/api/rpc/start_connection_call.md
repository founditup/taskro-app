# POST /rpc/start_connection_call

Create voice/video call signaling for an accepted direct connection using a caller-session UUID. Direct answer/end operations use the separate table service in the current implementation.

[API handbook](../README.md) · [RPC catalog](README.md) · [Authentication](../authentication.md) · [Errors and retries](../errors-and-retries.md)

## Transport and access

- Base: your configured Supabase project URL, followed by `/rest/v1`.
- Method/content type: `POST`, `application/json`.
- Headers: `apikey: <SUPABASE_PUBLISHABLE_KEY>` and `Authorization: Bearer <USER_ACCESS_TOKEN>`.
- Use a current session belonging to the intended actor. Grants, profile/membership checks, task state, called helpers, and RLS still apply.
- Examples are shape-only, synthetic, and not executed. Replace IDs, versions, state/payload, object paths, and enum choices using authorized current records; they are not valid workflow fixtures.

## Signature 1: `public.start_connection_call(uuid,text,uuid)`

| Argument | SQL type | Key required | SQL default when omitted | Meaning | Allowed enum values |
| --- | --- | --- | --- | --- | --- |
| `p_connection_id` | `uuid` | Yes | None | Accepted direct-connection ID, not a task-conversation ID. | Not declared in schema; inspect guards |
| `p_kind` | `text` | Yes | None | Call kind, validated by the function as voice/video. | Not declared in schema; inspect guards |
| `p_session` | `uuid` | Yes | None | Caller-session UUID for direct-call signaling. | Not declared in schema; inspect guards |

Required means JSON key presence. SQL-typed nullable schemas do not promise that null passes business guards. Omitted defaults and explicit null are different. `bigint` values require safe integer handling in JavaScript; financial `*_paise` values use paise, not display rupees.

### cURL request shape

```sh
curl --request POST "${SUPABASE_URL}/rest/v1/rpc/start_connection_call" \
  --header "apikey: ${SUPABASE_PUBLISHABLE_KEY}" \
  --header "Authorization: Bearer ${USER_ACCESS_TOKEN}" \
  --header 'Content-Type: application/json' \
  --data '{"p_connection_id":"11111111-1111-4111-8111-111111111111","p_kind":"voice","p_session":"11111111-1111-4111-8111-111111111111"}'
```

### Supabase JavaScript request shape

```js
const args = {
  "p_connection_id": "11111111-1111-4111-8111-111111111111",
  "p_kind": "voice",
  "p_session": "11111111-1111-4111-8111-111111111111"
};
const { data, error } = await supabase.rpc('start_connection_call', args);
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

Declared SQL return: `uuid`.

The OpenAPI response schema is reproduced below. `x-unresolved` explicitly identifies composite/JSON fields that the source inventory does not infer; it is not an empty-object promise or a complete business-response contract.

```json
{
  "type": [
    "string",
    "null"
  ],
  "format": "uuid",
  "x-postgres-type": "uuid",
  "x-postgres-returns": "uuid"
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

Security: **invoker**. SQL volatility: **volatile**. Neither grants nor volatility establish a stable public API promise.

Admin role references observed in the body: none detected. References can belong to alternative branches; absence does not mean unrestricted access.

**Concurrency:** no `p_expected_version` argument is declared for this signature. This does not imply no locking, contention, expiry, or other state guards.

| Observed SQLSTATE | Observed exception message |
| --- | --- |
| `42501` | An active accepted connection is required |
| `22023` | There is already a call in progress |

These are source-observed exceptions, not an exhaustive error list or an inferred HTTP mapping. The gateway may reject credentials or overload resolution before SQL executes. Business failures may also be encoded in JSON results.

### Definition and usage

- [supabase/migrations/20261028223654_direct_webrtc_connection_calls.sql:54](../../../supabase/migrations/20261028223654_direct_webrtc_connection_calls.sql#L54) — create

## Application integration points

- [apps/mobile/src/features/calls/connectionSignaling.ts:17](../../../apps/mobile/src/features/calls/connectionSignaling.ts#L17) — direct

## Integration checks

1. Verify the intended project has the matching migrations and exposed schema.
2. Exercise the permitted actor and an unrelated/unauthorized actor in an isolated environment.
3. Verify stale versions, blocked/expired/state-ineligible records, and reload after an ambiguous response where applicable.
4. Validate the actual result before presenting success; do not infer assignment, receipt, completion, or payout from an unrelated field.

Generated by `node scripts/generate-api-guides.mjs`. Edit the source contracts or reviewed generator metadata, then regenerate. No live request, credential, or database access is performed.

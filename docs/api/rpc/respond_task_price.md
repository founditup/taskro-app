# POST /rpc/respond_task_price

Let the owning customer accept, reject, question, or answer the current pricing entry as permitted by its state. The entry ID must match the current conversation.

[API handbook](../README.md) · [RPC catalog](README.md) · [Authentication](../authentication.md) · [Errors and retries](../errors-and-retries.md)

## Transport and access

- Base: your configured Supabase project URL, followed by `/rest/v1`.
- Method/content type: `POST`, `application/json`.
- Headers: `apikey: <SUPABASE_PUBLISHABLE_KEY>` and `Authorization: Bearer <USER_ACCESS_TOKEN>`.
- Use a current session belonging to the intended actor. Grants, profile/membership checks, task state, called helpers, and RLS still apply.
- Examples are shape-only, synthetic, and not executed. Replace IDs, versions, state/payload, object paths, and enum choices using authorized current records; they are not valid workflow fixtures.

## Signature 1: `public.respond_task_price(uuid,bigint,text,text)`

| Argument | SQL type | Key required | SQL default when omitted | Meaning | Allowed enum values |
| --- | --- | --- | --- | --- | --- |
| `p_task_id` | `uuid` | Yes | None | Existing task ID visible to and actionable by the caller. | Not declared in schema; inspect guards |
| `p_entry_id` | `bigint` | Yes | None | Current pricing conversation entry ID; stale entries cannot be answered as current. | Not declared in schema; inspect guards |
| `p_action` | `text` | Yes | None | Customer action on the current pricing entry; permitted actions depend on offered/question state. | Not declared in schema; inspect guards |
| `p_message` | `text` | No | `null` | Pricing/approval conversation text, with function-specific optionality and length rules. | Not declared in schema; inspect guards |

Required means JSON key presence. SQL-typed nullable schemas do not promise that null passes business guards. Omitted defaults and explicit null are different. `bigint` values require safe integer handling in JavaScript; financial `*_paise` values use paise, not display rupees.

### cURL request shape

```sh
curl --request POST "${SUPABASE_URL}/rest/v1/rpc/respond_task_price" \
  --header "apikey: ${SUPABASE_PUBLISHABLE_KEY}" \
  --header "Authorization: Bearer ${USER_ACCESS_TOKEN}" \
  --header 'Content-Type: application/json' \
  --data '{"p_task_id":"11111111-1111-4111-8111-111111111111","p_entry_id":1,"p_action":"accept"}'
```

### Supabase JavaScript request shape

```js
const args = {
  "p_task_id": "11111111-1111-4111-8111-111111111111",
  "p_entry_id": 1,
  "p_action": "accept"
};
const { data, error } = await supabase.rpc('respond_task_price', args);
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

Admin role references observed in the body: none detected. References can belong to alternative branches; absence does not mean unrestricted access.

**Concurrency:** no `p_expected_version` argument is declared for this signature. This does not imply no locking, contention, expiry, or other state guards.

| Observed SQLSTATE | Observed exception message |
| --- | --- |
| `42501` | Customer required |
| `22023` | Response does not match current pricing entry |

These are source-observed exceptions, not an exhaustive error list or an inferred HTTP mapping. The gateway may reject credentials or overload resolution before SQL executes. Business failures may also be encoded in JSON results.

### Definition and usage

- [supabase/migrations/20261220133919_manual_task_pricing.sql:141](../../../supabase/migrations/20261220133919_manual_task_pricing.sql#L141) — create
- [supabase/migrations/20261222000000_admin_approval_broadcast.sql:166](../../../supabase/migrations/20261222000000_admin_approval_broadcast.sql#L166) — replace

## Application integration points

- [apps/mobile/src/features/customer/ManualPriceCard.tsx:43](../../../apps/mobile/src/features/customer/ManualPriceCard.tsx#L43) — direct

## Integration checks

1. Verify the intended project has the matching migrations and exposed schema.
2. Exercise the permitted actor and an unrelated/unauthorized actor in an isolated environment.
3. Verify stale versions, blocked/expired/state-ineligible records, and reload after an ambiguous response where applicable.
4. Validate the actual result before presenting success; do not infer assignment, receipt, completion, or payout from an unrelated field.

Generated by `node scripts/generate-api-guides.mjs`. Edit the source contracts or reviewed generator metadata, then regenerate. No live request, credential, or database access is performed.

# POST /rpc/accept_task_quote

Select an available task quote through the existing quote-selection workflow. This is distinct from accepting a manual admin pricing offer.

[API handbook](../README.md) · [RPC catalog](README.md) · [Authentication](../authentication.md) · [Errors and retries](../errors-and-retries.md)

## Transport and access

- Base: your configured Supabase project URL, followed by `/rest/v1`.
- Method/content type: `POST`, `application/json`.
- Headers: `apikey: <SUPABASE_PUBLISHABLE_KEY>` and `Authorization: Bearer <USER_ACCESS_TOKEN>`.
- Use a current session belonging to the intended actor. Grants, profile/membership checks, task state, called helpers, and RLS still apply.
- Examples are shape-only, synthetic, and not executed. Replace IDs, versions, state/payload, object paths, and enum choices using authorized current records; they are not valid workflow fixtures.

## Signature 1: `public.accept_task_quote(uuid)`

| Argument | SQL type | Key required | SQL default when omitted | Meaning | Allowed enum values |
| --- | --- | --- | --- | --- | --- |
| `p_quote_id` | `uuid` | Yes | None | Existing quote ID in the quote-selection workflow. | Not declared in schema; inspect guards |

Required means JSON key presence. SQL-typed nullable schemas do not promise that null passes business guards. Omitted defaults and explicit null are different. `bigint` values require safe integer handling in JavaScript; financial `*_paise` values use paise, not display rupees.

### cURL request shape

```sh
curl --request POST "${SUPABASE_URL}/rest/v1/rpc/accept_task_quote" \
  --header "apikey: ${SUPABASE_PUBLISHABLE_KEY}" \
  --header "Authorization: Bearer ${USER_ACCESS_TOKEN}" \
  --header 'Content-Type: application/json' \
  --data '{"p_quote_id":"11111111-1111-4111-8111-111111111111"}'
```

### Supabase JavaScript request shape

```js
const args = {
  "p_quote_id": "11111111-1111-4111-8111-111111111111"
};
const { data, error } = await supabase.rpc('accept_task_quote', args);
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
| `28000` | Sign in required |
| `P0002` | Quote not found |
| `42501` | Only the customer can select a quote |
| `22023` | Quote is no longer available |
| `22023` | TaskHero is unavailable |
| `22023` | Confirmed payment is required before selection |

These are source-observed exceptions, not an exhaustive error list or an inferred HTTP mapping. The gateway may reject credentials or overload resolution before SQL executes. Business failures may also be encoded in JSON results.

### Definition and usage

- [supabase/migrations/20261021221105_quotes_and_calls.sql:73](../../../supabase/migrations/20261021221105_quotes_and_calls.sql#L73) — create
- [supabase/migrations/20261021223920_optional_hero_kyc.sql:112](../../../supabase/migrations/20261021223920_optional_hero_kyc.sql#L112) — replace

## Application integration points

- [apps/mobile/app/(customer)/quotes.tsx:44](../../../apps/mobile/app/%28customer%29/quotes.tsx#L44) — direct

## Integration checks

1. Verify the intended project has the matching migrations and exposed schema.
2. Exercise the permitted actor and an unrelated/unauthorized actor in an isolated environment.
3. Verify stale versions, blocked/expired/state-ineligible records, and reload after an ambiguous response where applicable.
4. Validate the actual result before presenting success; do not infer assignment, receipt, completion, or payout from an unrelated field.

Generated by `node scripts/generate-api-guides.mjs`. Edit the source contracts or reviewed generator metadata, then regenerate. No live request, credential, or database access is performed.

# POST /rpc/admin_save_pricing_rule

Save a retained pricing-rule definition. Schema availability does not establish a live automated pricing engine or current UI support.

[API handbook](../README.md) · [RPC catalog](README.md) · [Authentication](../authentication.md) · [Errors and retries](../errors-and-retries.md)

## Transport and access

- Base: your configured Supabase project URL, followed by `/rest/v1`.
- Method/content type: `POST`, `application/json`.
- Headers: `apikey: <SUPABASE_PUBLISHABLE_KEY>` and `Authorization: Bearer <USER_ACCESS_TOKEN>`.
- Use a current session belonging to the intended actor. Grants, profile/membership checks, task state, called helpers, and RLS still apply.
- Examples are shape-only, synthetic, and not executed. Replace IDs, versions, state/payload, object paths, and enum choices using authorized current records; they are not valid workflow fixtures.

## Signature 1: `public.admin_save_pricing_rule(uuid,text,uuid,text,bigint,bigint,bigint,bigint,integer,boolean)`

| Argument | SQL type | Key required | SQL default when omitted | Meaning | Allowed enum values |
| --- | --- | --- | --- | --- | --- |
| `p_id` | `uuid` | Yes | None | Relevant category/rule record ID; inspect source for supported create/null behavior. | Not declared in schema; inspect guards |
| `p_name` | `text` | Yes | None | Category or pricing-rule display name. | Not declared in schema; inspect guards |
| `p_category_id` | `uuid` | Yes | None | Referenced catalog category identifier. | Not declared in schema; inspect guards |
| `p_city` | `text` | Yes | None | Pricing-rule city in the currently accepted format. | Not declared in schema; inspect guards |
| `p_base_fee_paise` | `bigint` | Yes | None | Pricing-rule base amount in paise, not a claim that the live booking engine consumes it. | Not declared in schema; inspect guards |
| `p_per_km_paise` | `bigint` | Yes | None | Pricing-rule amount in paise per kilometre. | Not declared in schema; inspect guards |
| `p_per_minute_paise` | `bigint` | Yes | None | Pricing-rule amount in paise per minute. | Not declared in schema; inspect guards |
| `p_minimum_fee_paise` | `bigint` | Yes | None | Pricing-rule minimum amount in paise. | Not declared in schema; inspect guards |
| `p_platform_fee_bps` | `integer` | Yes | None | Platform fee in basis points; 100 basis points is one percentage point. | Not declared in schema; inspect guards |
| `p_active` | `boolean` | Yes | None | Activation flag for this catalog category or pricing rule. | Not declared in schema; inspect guards |

Required means JSON key presence. SQL-typed nullable schemas do not promise that null passes business guards. Omitted defaults and explicit null are different. `bigint` values require safe integer handling in JavaScript; financial `*_paise` values use paise, not display rupees.

### cURL request shape

```sh
curl --request POST "${SUPABASE_URL}/rest/v1/rpc/admin_save_pricing_rule" \
  --header "apikey: ${SUPABASE_PUBLISHABLE_KEY}" \
  --header "Authorization: Bearer ${USER_ACCESS_TOKEN}" \
  --header 'Content-Type: application/json' \
  --data '{"p_id":"11111111-1111-4111-8111-111111111111","p_name":"Replace with validated input","p_category_id":"11111111-1111-4111-8111-111111111111","p_city":"Replace with validated input","p_base_fee_paise":5000,"p_per_km_paise":5000,"p_per_minute_paise":5000,"p_minimum_fee_paise":5000,"p_platform_fee_bps":1,"p_active":false}'
```

### Supabase JavaScript request shape

```js
const args = {
  "p_id": "11111111-1111-4111-8111-111111111111",
  "p_name": "Replace with validated input",
  "p_category_id": "11111111-1111-4111-8111-111111111111",
  "p_city": "Replace with validated input",
  "p_base_fee_paise": 5000,
  "p_per_km_paise": 5000,
  "p_per_minute_paise": 5000,
  "p_minimum_fee_paise": 5000,
  "p_platform_fee_bps": 1,
  "p_active": false
};
const { data, error } = await supabase.rpc('admin_save_pricing_rule', args);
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

Declared SQL return: `public.pricing_rules`.

The OpenAPI response schema is reproduced below. `x-unresolved` explicitly identifies composite/JSON fields that the source inventory does not infer; it is not an empty-object promise or a complete business-response contract.

```json
{
  "x-postgres-type": "public.pricing_rules",
  "x-unresolved": "SQL composite/domain/record shape is unresolved; no JSON envelope or fields inferred.",
  "x-postgres-returns": "public.pricing_rules"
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

Admin role references observed in the body: `finance`, `operations`. References can belong to alternative branches; absence does not mean unrestricted access.

**Concurrency:** no `p_expected_version` argument is declared for this signature. This does not imply no locking, contention, expiry, or other state guards.

| Observed SQLSTATE | Observed exception message |
| --- | --- |
| `42501` | Finance or operations administrator required |
| `22023` | Invalid pricing values |
| `P0002` | Pricing rule not found |

These are source-observed exceptions, not an exhaustive error list or an inferred HTTP mapping. The gateway may reject credentials or overload resolution before SQL executes. Business failures may also be encoded in JSON results.

### Definition and usage

- [supabase/migrations/20261005020000_admin_catalog.sql:30](../../../supabase/migrations/20261005020000_admin_catalog.sql#L30) — create

## Application integration points

No current literal application call site was discovered. Database availability is not a claim that a customer/worker/admin UI exposes this operation.

## Integration checks

1. Verify the intended project has the matching migrations and exposed schema.
2. Exercise the permitted actor and an unrelated/unauthorized actor in an isolated environment.
3. Verify stale versions, blocked/expired/state-ineligible records, and reload after an ambiguous response where applicable.
4. Validate the actual result before presenting success; do not infer assignment, receipt, completion, or payout from an unrelated field.

Generated by `node scripts/generate-api-guides.mjs`. Edit the source contracts or reviewed generator metadata, then regenerate. No live request, credential, or database access is performed.

# POST /rpc/admin_save_category

Create or update catalog category fields through the authorized administration command. Review current ID/upsert and slug rules in source.

[API handbook](../README.md) · [RPC catalog](README.md) · [Authentication](../authentication.md) · [Errors and retries](../errors-and-retries.md)

## Transport and access

- Base: your configured Supabase project URL, followed by `/rest/v1`.
- Method/content type: `POST`, `application/json`.
- Headers: `apikey: <SUPABASE_PUBLISHABLE_KEY>` and `Authorization: Bearer <USER_ACCESS_TOKEN>`.
- Use a current session belonging to the intended actor. Grants, profile/membership checks, task state, called helpers, and RLS still apply.
- Examples are shape-only, synthetic, and not executed. Replace IDs, versions, state/payload, object paths, and enum choices using authorized current records; they are not valid workflow fixtures.

## Signature 1: `public.admin_save_category(uuid,text,text,text,boolean,boolean,integer)`

| Argument | SQL type | Key required | SQL default when omitted | Meaning | Allowed enum values |
| --- | --- | --- | --- | --- | --- |
| `p_id` | `uuid` | Yes | None | Relevant category/rule record ID; inspect source for supported create/null behavior. | Not declared in schema; inspect guards |
| `p_slug` | `text` | Yes | None | Catalog category slug, subject to current validation/upsert rules. | Not declared in schema; inspect guards |
| `p_name` | `text` | Yes | None | Category or pricing-rule display name. | Not declared in schema; inspect guards |
| `p_description` | `text` | Yes | None | Category description for the catalog entry. | Not declared in schema; inspect guards |
| `p_active` | `boolean` | Yes | None | Activation flag for this catalog category or pricing rule. | Not declared in schema; inspect guards |
| `p_requires_kyc` | `boolean` | Yes | None | Category metadata; not a universal requirement that all workers upload identity documents. | Not declared in schema; inspect guards |
| `p_sort_order` | `integer` | Yes | None | Category display ordering value. | Not declared in schema; inspect guards |

Required means JSON key presence. SQL-typed nullable schemas do not promise that null passes business guards. Omitted defaults and explicit null are different. `bigint` values require safe integer handling in JavaScript; financial `*_paise` values use paise, not display rupees.

### cURL request shape

```sh
curl --request POST "${SUPABASE_URL}/rest/v1/rpc/admin_save_category" \
  --header "apikey: ${SUPABASE_PUBLISHABLE_KEY}" \
  --header "Authorization: Bearer ${USER_ACCESS_TOKEN}" \
  --header 'Content-Type: application/json' \
  --data '{"p_id":"11111111-1111-4111-8111-111111111111","p_slug":"Replace with validated input","p_name":"Replace with validated input","p_description":"Replace with validated input","p_active":false,"p_requires_kyc":false,"p_sort_order":1}'
```

### Supabase JavaScript request shape

```js
const args = {
  "p_id": "11111111-1111-4111-8111-111111111111",
  "p_slug": "Replace with validated input",
  "p_name": "Replace with validated input",
  "p_description": "Replace with validated input",
  "p_active": false,
  "p_requires_kyc": false,
  "p_sort_order": 1
};
const { data, error } = await supabase.rpc('admin_save_category', args);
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

Declared SQL return: `public.categories`.

The OpenAPI response schema is reproduced below. `x-unresolved` explicitly identifies composite/JSON fields that the source inventory does not infer; it is not an empty-object promise or a complete business-response contract.

```json
{
  "x-postgres-type": "public.categories",
  "x-unresolved": "SQL composite/domain/record shape is unresolved; no JSON envelope or fields inferred.",
  "x-postgres-returns": "public.categories"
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

Admin role references observed in the body: `operations`. References can belong to alternative branches; absence does not mean unrestricted access.

**Concurrency:** no `p_expected_version` argument is declared for this signature. This does not imply no locking, contention, expiry, or other state guards.

| Observed SQLSTATE | Observed exception message |
| --- | --- |
| `42501` | Operations administrator required |
| `22023` | Invalid category slug or name |
| `P0002` | Category not found |

These are source-observed exceptions, not an exhaustive error list or an inferred HTTP mapping. The gateway may reject credentials or overload resolution before SQL executes. Business failures may also be encoded in JSON results.

### Definition and usage

- [supabase/migrations/20261005020000_admin_catalog.sql:2](../../../supabase/migrations/20261005020000_admin_catalog.sql#L2) — create
- [supabase/migrations/20261005040000_category_upsert.sql:2](../../../supabase/migrations/20261005040000_category_upsert.sql#L2) — replace
- [supabase/migrations/20261021223920_optional_hero_kyc.sql:189](../../../supabase/migrations/20261021223920_optional_hero_kyc.sql#L189) — replace

## Application integration points

- [apps/admin/components/admin-dashboard.tsx:212](../../../apps/admin/components/admin-dashboard.tsx#L212) — direct

## Integration checks

1. Verify the intended project has the matching migrations and exposed schema.
2. Exercise the permitted actor and an unrelated/unauthorized actor in an isolated environment.
3. Verify stale versions, blocked/expired/state-ineligible records, and reload after an ambiguous response where applicable.
4. Validate the actual result before presenting success; do not infer assignment, receipt, completion, or payout from an unrelated field.

Generated by `node scripts/generate-api-guides.mjs`. Edit the source contracts or reviewed generator metadata, then regenerate. No live request, credential, or database access is performed.

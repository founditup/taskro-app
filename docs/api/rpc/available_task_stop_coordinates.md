# POST /rpc/available_task_stop_coordinates

Read the stop coordinates currently visible to the worker dispatch workflow. Visibility is controlled by the function and current task eligibility rules.

[API handbook](../README.md) · [RPC catalog](README.md) · [Authentication](../authentication.md) · [Errors and retries](../errors-and-retries.md)

## Transport and access

- Base: your configured Supabase project URL, followed by `/rest/v1`.
- Method/content type: `POST`, `application/json`.
- Headers: `apikey: <SUPABASE_PUBLISHABLE_KEY>` and `Authorization: Bearer <USER_ACCESS_TOKEN>`.
- Use a current session belonging to the intended actor. Grants, profile/membership checks, task state, called helpers, and RLS still apply.
- Examples are shape-only, synthetic, and not executed. Replace IDs, versions, state/payload, object paths, and enum choices using authorized current records; they are not valid workflow fixtures.

## Signature 1: `public.available_task_stop_coordinates()`

| Argument | SQL type | Key required | SQL default when omitted | Meaning | Allowed enum values |
| --- | --- | --- | --- | --- | --- |
| No arguments | — | — | Send `{}` | — | — |

Required means JSON key presence. SQL-typed nullable schemas do not promise that null passes business guards. Omitted defaults and explicit null are different. `bigint` values require safe integer handling in JavaScript; financial `*_paise` values use paise, not display rupees.

### cURL request shape

```sh
curl --request POST "${SUPABASE_URL}/rest/v1/rpc/available_task_stop_coordinates" \
  --header "apikey: ${SUPABASE_PUBLISHABLE_KEY}" \
  --header "Authorization: Bearer ${USER_ACCESS_TOKEN}" \
  --header 'Content-Type: application/json' \
  --data '{}'
```

### Supabase JavaScript request shape

```js
const args = {};
const { data, error } = await supabase.rpc('available_task_stop_coordinates', args);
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

Declared SQL return: `table(task_id uuid,sequence_no smallint,latitude numeric,longitude numeric)`.

The OpenAPI response schema is reproduced below. `x-unresolved` explicitly identifies composite/JSON fields that the source inventory does not infer; it is not an empty-object promise or a complete business-response contract.

```json
{
  "type": "array",
  "items": {
    "type": "object",
    "properties": {
      "task_id": {
        "type": [
          "string",
          "null"
        ],
        "format": "uuid",
        "x-postgres-type": "uuid"
      },
      "sequence_no": {
        "type": [
          "integer",
          "null"
        ],
        "format": "int32",
        "x-postgres-type": "smallint"
      },
      "latitude": {
        "type": [
          "number",
          "null"
        ],
        "x-postgres-type": "numeric"
      },
      "longitude": {
        "type": [
          "number",
          "null"
        ],
        "x-postgres-type": "numeric"
      }
    },
    "required": [
      "task_id",
      "sequence_no",
      "latitude",
      "longitude"
    ]
  },
  "x-postgres-returns": "table(task_id uuid,sequence_no smallint,latitude numeric,longitude numeric)"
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

Security: **definer**. SQL volatility: **stable**. Neither grants nor volatility establish a stable public API promise.

Admin role references observed in the body: none detected. References can belong to alternative branches; absence does not mean unrestricted access.

**Concurrency:** no `p_expected_version` argument is declared for this signature. This does not imply no locking, contention, expiry, or other state guards.

| Observed SQLSTATE | Observed exception message |
| --- | --- |
| — | No explicit RAISE EXCEPTION was extracted from this body. Called helpers and RLS may still reject access. |

These are source-observed exceptions, not an exhaustive error list or an inferred HTTP mapping. The gateway may reject credentials or overload resolution before SQL executes. Business failures may also be encoded in JSON results.

### Definition and usage

- [supabase/migrations/20261011143000_hero_claim_location_guard.sql:2](../../../supabase/migrations/20261011143000_hero_claim_location_guard.sql#L2) — create
- [supabase/migrations/20261021223920_optional_hero_kyc.sql:50](../../../supabase/migrations/20261021223920_optional_hero_kyc.sql#L50) — replace
- [supabase/migrations/20261222000000_admin_approval_broadcast.sql:266](../../../supabase/migrations/20261222000000_admin_approval_broadcast.sql#L266) — replace

## Application integration points

- [apps/mobile/src/features/hero/live.ts:105](../../../apps/mobile/src/features/hero/live.ts#L105) — direct
- [apps/mobile/src/features/hero/live.ts:129](../../../apps/mobile/src/features/hero/live.ts#L129) — direct

## Integration checks

1. Verify the intended project has the matching migrations and exposed schema.
2. Exercise the permitted actor and an unrelated/unauthorized actor in an isolated environment.
3. Verify stale versions, blocked/expired/state-ineligible records, and reload after an ambiguous response where applicable.
4. Validate the actual result before presenting success; do not infer assignment, receipt, completion, or payout from an unrelated field.

Generated by `node scripts/generate-api-guides.mjs`. Edit the source contracts or reviewed generator metadata, then regenerate. No live request, credential, or database access is performed.

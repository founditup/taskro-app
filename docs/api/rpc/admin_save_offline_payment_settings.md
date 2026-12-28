# POST /rpc/admin_save_offline_payment_settings

Save company receiving instructions and publication state. The retained six-argument overload preserves the current QR path; the seven-argument overload can set or clear it.

[API handbook](../README.md) · [RPC catalog](README.md) · [Authentication](../authentication.md) · [Errors and retries](../errors-and-retries.md)

## Transport and access

- Base: your configured Supabase project URL, followed by `/rest/v1`.
- Method/content type: `POST`, `application/json`.
- Headers: `apikey: <SUPABASE_PUBLISHABLE_KEY>` and `Authorization: Bearer <USER_ACCESS_TOKEN>`.
- Use a current session belonging to the intended actor. Grants, profile/membership checks, task state, called helpers, and RLS still apply.
- Examples are shape-only, synthetic, and not executed. Replace IDs, versions, state/payload, object paths, and enum choices using authorized current records; they are not valid workflow fixtures.

## Signature 1: `public.admin_save_offline_payment_settings(boolean,text,text,text,text,integer)`

| Argument | SQL type | Key required | SQL default when omitted | Meaning | Allowed enum values |
| --- | --- | --- | --- | --- | --- |
| `p_is_active` | `boolean` | Yes | None | Whether receiving instructions are published/active. | Not declared in schema; inspect guards |
| `p_instructions` | `text` | Yes | None | Customer-visible company receiving instructions. | Not declared in schema; inspect guards |
| `p_payment_link` | `text` | Yes | None | Company-approved receiving link; permitted format and optionality follow current guards. | Not declared in schema; inspect guards |
| `p_upi_vpa` | `text` | Yes | None | Company-approved receiving UPI address; do not use an invented real destination. | Not declared in schema; inspect guards |
| `p_upi_payee` | `text` | Yes | None | Published approved company receiving payee name. | Not declared in schema; inspect guards |
| `p_expected_version` | `integer` | Yes | None | Current version of the exact resource being changed; task, work-note, room and settings counters differ. | Not declared in schema; inspect guards |

Required means JSON key presence. SQL-typed nullable schemas do not promise that null passes business guards. Omitted defaults and explicit null are different. `bigint` values require safe integer handling in JavaScript; financial `*_paise` values use paise, not display rupees.

### cURL request shape

```sh
curl --request POST "${SUPABASE_URL}/rest/v1/rpc/admin_save_offline_payment_settings" \
  --header "apikey: ${SUPABASE_PUBLISHABLE_KEY}" \
  --header "Authorization: Bearer ${USER_ACCESS_TOKEN}" \
  --header 'Content-Type: application/json' \
  --data '{"p_is_active":false,"p_instructions":"Replace with validated input","p_payment_link":"https://example.com/replace-with-approved-destination","p_upi_vpa":"Replace with validated input","p_upi_payee":"Replace with validated input","p_expected_version":1}'
```

### Supabase JavaScript request shape

```js
const args = {
  "p_is_active": false,
  "p_instructions": "Replace with validated input",
  "p_payment_link": "https://example.com/replace-with-approved-destination",
  "p_upi_vpa": "Replace with validated input",
  "p_upi_payee": "Replace with validated input",
  "p_expected_version": 1
};
const { data, error } = await supabase.rpc('admin_save_offline_payment_settings', args);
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

Declared SQL return: `public.offline_payment_settings`.

The OpenAPI response schema is reproduced below. `x-unresolved` explicitly identifies composite/JSON fields that the source inventory does not infer; it is not an empty-object promise or a complete business-response contract.

```json
{
  "anyOf": [
    {
      "x-postgres-type": "public.offline_payment_settings",
      "x-unresolved": "SQL composite/domain/record shape is unresolved; no JSON envelope or fields inferred.",
      "x-postgres-returns": "public.offline_payment_settings"
    },
    {
      "x-postgres-type": "public.offline_payment_settings",
      "x-unresolved": "SQL composite/domain/record shape is unresolved; no JSON envelope or fields inferred.",
      "x-postgres-returns": "public.offline_payment_settings"
    }
  ]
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

**Concurrency:** includes `p_expected_version`. Load the resource’s current version, and refresh after conflict. Task and work-note versions are separate.

| Observed SQLSTATE | Observed exception message |
| --- | --- |
| `42501` | Finance or operations administrator required |
| `40001` | Settings changed; reload and retry |

These are source-observed exceptions, not an exhaustive error list or an inferred HTTP mapping. The gateway may reject credentials or overload resolution before SQL executes. Business failures may also be encoded in JSON results.

### Definition and usage

- [supabase/migrations/20261011130201_offline_payment_instructions.sql:46](../../../supabase/migrations/20261011130201_offline_payment_instructions.sql#L46) — create

## Signature 2: `public.admin_save_offline_payment_settings(boolean,text,text,text,text,integer,text)`

| Argument | SQL type | Key required | SQL default when omitted | Meaning | Allowed enum values |
| --- | --- | --- | --- | --- | --- |
| `p_is_active` | `boolean` | Yes | None | Whether receiving instructions are published/active. | Not declared in schema; inspect guards |
| `p_instructions` | `text` | Yes | None | Customer-visible company receiving instructions. | Not declared in schema; inspect guards |
| `p_payment_link` | `text` | Yes | None | Company-approved receiving link; permitted format and optionality follow current guards. | Not declared in schema; inspect guards |
| `p_upi_vpa` | `text` | Yes | None | Company-approved receiving UPI address; do not use an invented real destination. | Not declared in schema; inspect guards |
| `p_upi_payee` | `text` | Yes | None | Published approved company receiving payee name. | Not declared in schema; inspect guards |
| `p_expected_version` | `integer` | Yes | None | Current version of the exact resource being changed; task, work-note, room and settings counters differ. | Not declared in schema; inspect guards |
| `p_upi_qr_path` | `text` | Yes | None | Receiving-QR object path. The seven-argument overload can set/clear it; the six-argument overload preserves it. | Not declared in schema; inspect guards |

Required means JSON key presence. SQL-typed nullable schemas do not promise that null passes business guards. Omitted defaults and explicit null are different. `bigint` values require safe integer handling in JavaScript; financial `*_paise` values use paise, not display rupees.

### cURL request shape

```sh
curl --request POST "${SUPABASE_URL}/rest/v1/rpc/admin_save_offline_payment_settings" \
  --header "apikey: ${SUPABASE_PUBLISHABLE_KEY}" \
  --header "Authorization: Bearer ${USER_ACCESS_TOKEN}" \
  --header 'Content-Type: application/json' \
  --data '{"p_is_active":false,"p_instructions":"Replace with validated input","p_payment_link":"https://example.com/replace-with-approved-destination","p_upi_vpa":"Replace with validated input","p_upi_payee":"Replace with validated input","p_expected_version":1,"p_upi_qr_path":"REPLACE_WITH_AUTHORIZED_OBJECT_PATH"}'
```

### Supabase JavaScript request shape

```js
const args = {
  "p_is_active": false,
  "p_instructions": "Replace with validated input",
  "p_payment_link": "https://example.com/replace-with-approved-destination",
  "p_upi_vpa": "Replace with validated input",
  "p_upi_payee": "Replace with validated input",
  "p_expected_version": 1,
  "p_upi_qr_path": "REPLACE_WITH_AUTHORIZED_OBJECT_PATH"
};
const { data, error } = await supabase.rpc('admin_save_offline_payment_settings', args);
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

Declared SQL return: `public.offline_payment_settings`.

The OpenAPI response schema is reproduced below. `x-unresolved` explicitly identifies composite/JSON fields that the source inventory does not infer; it is not an empty-object promise or a complete business-response contract.

```json
{
  "anyOf": [
    {
      "x-postgres-type": "public.offline_payment_settings",
      "x-unresolved": "SQL composite/domain/record shape is unresolved; no JSON envelope or fields inferred.",
      "x-postgres-returns": "public.offline_payment_settings"
    },
    {
      "x-postgres-type": "public.offline_payment_settings",
      "x-unresolved": "SQL composite/domain/record shape is unresolved; no JSON envelope or fields inferred.",
      "x-postgres-returns": "public.offline_payment_settings"
    }
  ]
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

**Concurrency:** includes `p_expected_version`. Load the resource’s current version, and refresh after conflict. Task and work-note versions are separate.

| Observed SQLSTATE | Observed exception message |
| --- | --- |
| `42501` | Finance or operations administrator required |
| `22023` | Upload a company QR image before saving its path |
| `40001` | Settings changed; reload and retry |

These are source-observed exceptions, not an exhaustive error list or an inferred HTTP mapping. The gateway may reject credentials or overload resolution before SQL executes. Business failures may also be encoded in JSON results.

### Definition and usage

- [supabase/migrations/20261225190631_company_upi_qr_upload.sql:35](../../../supabase/migrations/20261225190631_company_upi_qr_upload.sql#L35) — create

## Application integration points

- [apps/admin/components/offline-payments.tsx:137](../../../apps/admin/components/offline-payments.tsx#L137) — direct

## Integration checks

1. Verify the intended project has the matching migrations and exposed schema.
2. Exercise the permitted actor and an unrelated/unauthorized actor in an isolated environment.
3. Verify stale versions, blocked/expired/state-ineligible records, and reload after an ambiguous response where applicable.
4. Validate the actual result before presenting success; do not infer assignment, receipt, completion, or payout from an unrelated field.

Generated by `node scripts/generate-api-guides.mjs`. Edit the source contracts or reviewed generator metadata, then regenerate. No live request, credential, or database access is performed.

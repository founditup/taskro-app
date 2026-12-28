# POST /rpc/admin_record_offline_payment

Record independently verified manual payment receipt using the required amount, reference, private proof path, and note. This is not gateway capture or proof of an automated bank transfer.

[API handbook](../README.md) · [RPC catalog](README.md) · [Authentication](../authentication.md) · [Errors and retries](../errors-and-retries.md)

## Transport and access

- Base: your configured Supabase project URL, followed by `/rest/v1`.
- Method/content type: `POST`, `application/json`.
- Headers: `apikey: <SUPABASE_PUBLISHABLE_KEY>` and `Authorization: Bearer <USER_ACCESS_TOKEN>`.
- Use a current session belonging to the intended actor. Grants, profile/membership checks, task state, called helpers, and RLS still apply.
- Examples are shape-only, synthetic, and not executed. Replace IDs, versions, state/payload, object paths, and enum choices using authorized current records; they are not valid workflow fixtures.

## Signature 1: `public.admin_record_offline_payment(uuid,bigint,text,text,text)`

| Argument | SQL type | Key required | SQL default when omitted | Meaning | Allowed enum values |
| --- | --- | --- | --- | --- | --- |
| `p_task_id` | `uuid` | Yes | None | Existing task ID visible to and actionable by the caller. | Not declared in schema; inspect guards |
| `p_amount_paise` | `bigint` | Yes | None | Integer paise amount; null selects the pricing-question branch only where supported. | Not declared in schema; inspect guards |
| `p_payer_reference` | `text` | Yes | None | Transfer reference checked by the relevant payment claim/receipt workflow. | Not declared in schema; inspect guards |
| `p_proof_storage_path` | `text` | Yes | None | Authorized private finance evidence object path, not a signed URL. | Not declared in schema; inspect guards |
| `p_note` | `text` | Yes | None | Finance settlement note associated with independent receipt confirmation. | Not declared in schema; inspect guards |

Required means JSON key presence. SQL-typed nullable schemas do not promise that null passes business guards. Omitted defaults and explicit null are different. `bigint` values require safe integer handling in JavaScript; financial `*_paise` values use paise, not display rupees.

### cURL request shape

```sh
curl --request POST "${SUPABASE_URL}/rest/v1/rpc/admin_record_offline_payment" \
  --header "apikey: ${SUPABASE_PUBLISHABLE_KEY}" \
  --header "Authorization: Bearer ${USER_ACCESS_TOKEN}" \
  --header 'Content-Type: application/json' \
  --data '{"p_task_id":"11111111-1111-4111-8111-111111111111","p_amount_paise":5000,"p_payer_reference":"Replace with validated input","p_proof_storage_path":"REPLACE_WITH_AUTHORIZED_OBJECT_PATH","p_note":"Replace with validated input"}'
```

### Supabase JavaScript request shape

```js
const args = {
  "p_task_id": "11111111-1111-4111-8111-111111111111",
  "p_amount_paise": 5000,
  "p_payer_reference": "Replace with validated input",
  "p_proof_storage_path": "REPLACE_WITH_AUTHORIZED_OBJECT_PATH",
  "p_note": "Replace with validated input"
};
const { data, error } = await supabase.rpc('admin_record_offline_payment', args);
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

Admin role references observed in the body: `finance`. References can belong to alternative branches; absence does not mean unrestricted access.

**Concurrency:** no `p_expected_version` argument is declared for this signature. This does not imply no locking, contention, expiry, or other state guards.

| Observed SQLSTATE | Observed exception message |
| --- | --- |
| `42501` | Finance administrator required |
| `22023` | A valid transfer reference and settlement note are required |
| `22023` | The receipt path must belong to this task |
| `22023` | Upload your receipt screenshot before recording payment |
| `22023` | An online task awaiting payment is required |
| `22023` | The settled amount must match this task amount |
| `23505` | This task already has a captured charge |

These are source-observed exceptions, not an exhaustive error list or an inferred HTTP mapping. The gateway may reject credentials or overload resolution before SQL executes. Business failures may also be encoded in JSON results.

### Definition and usage

- [supabase/migrations/20261011135409_admin_manual_payment_receipts.sql:34](../../../supabase/migrations/20261011135409_admin_manual_payment_receipts.sql#L34) — create

## Application integration points

- [apps/admin/components/offline-payments.tsx:169](../../../apps/admin/components/offline-payments.tsx#L169) — direct

## Integration checks

1. Verify the intended project has the matching migrations and exposed schema.
2. Exercise the permitted actor and an unrelated/unauthorized actor in an isolated environment.
3. Verify stale versions, blocked/expired/state-ineligible records, and reload after an ambiguous response where applicable.
4. Validate the actual result before presenting success; do not infer assignment, receipt, completion, or payout from an unrelated field.

Generated by `node scripts/generate-api-guides.mjs`. Edit the source contracts or reviewed generator metadata, then regenerate. No live request, credential, or database access is performed.

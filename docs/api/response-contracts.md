# Reading response contracts

Not all Supabase functions return a task, and not every successful HTTP response represents business success. The endpoint catalog preserves declared SQL returns and inferred schemas. This page explains additional result expectations visible in current application callers, without presenting a full database row as a stable public DTO.

## Completion-code JSON

The current client implementation is [data/completion.ts](../../apps/mobile/src/data/completion.ts). It accepts an object or a single-row array and validates required fields after transport success.

| Operation | Client-consumed result |
| --- | --- |
| `task_completion_code_status` | `status` in `not_issued`, `active`, `expired`, `locked`, `verified`; `expires_at` string or null; `attempts_remaining` integer or null |
| `request_task_completion_code` | Requires `ok: true`, six-digit string `code`, future `expires_at`; reads finite `retry_after_seconds` when supplied |
| `complete_task_with_code` | Requires boolean `ok`; on success, `task.id` must match and `task.status` must be `completed`; on failure the client reads `error`, optional `attempts_remaining`, and valid `retry_at` |

Illustrative business failure inside a successful transport response:

```json
{
  "ok": false,
  "error": "invalid_code",
  "attempts_remaining": 3
}
```

Other client-recognized completion failure names include `rate_limited`, `locked`, `expired_code`, and `code_required`. Fields depend on the branch; this is not a claim that every failure contains every optional field. Do not log issued/submitted codes or automatically repeat an incorrect code. The endpoint-specific SQL guards can also raise transport-visible errors before a JSON business result is returned.

## Task and administration rows

Many commands declare a composite SQL row such as `public.tasks`, `public.categories`, or `public.hero_profiles`. The RPC generator intentionally does not flatten every migration-defined table into a purported stable public response DTO. Inspect the latest row definition, function, and caller when integrating a new field.

For example, the current admin pricing/approval helper checks the returned task identifier before presenting success. The worker claim path must reload or inspect authoritative assignment state, not simply assume the availability notification reserved the task. An accepted price, approved task, payment record, completed task, and released payout are separate facts.

When the catalog displays `x-unresolved`, do not deserialize into an empty object, guess a universal `{success,data}` envelope, or assume every composite result has the same object/array representation. Preserve explicit validation and feature-specific recovery.

## Scalar and table returns

`start_task_call` and `start_connection_call` declare UUID results. The current call services then load the corresponding call record. `answer_task_call` and `end_task_call` return void; they do not return a conversation row. Void response representation can depend on PostgREST preferences.

`admin_demo_requests`, `available_task_stop_coordinates`, and `task_chat_people` declare table-shaped results whose columns are shown in their generated response schemas. Empty authorized result sets can be valid; they do not prove that no records exist globally. Demo room state remains application-specific JSON and must be validated by the current sample bridge.

## Examples versus guarantees

Generated examples validate required keys, primitive types, and declared enums; they are not executed against a database. They do not satisfy membership, ownership, current version, service area, payment, proof, expiry, or valid state-transition requirements. Code samples using a synthetic UUID or an empty JSON state are documentation shapes, not acceptance fixtures.

# GET and POST /api/internal/task-emails

**Internal operator endpoint. Both methods send emails.** GET is not a read-only health probe; POST is the exact `POST = GET` alias. Do not visit this endpoint to test connectivity or invoke it from the public API reference.

Sources: [route](../../../apps/admin/app/api/internal/task-emails/route.ts), [delivery helper](../../../apps/admin/lib/task-emails.ts), [outbox migration](../../../supabase/migrations/20261224202807_task_email_outbox.sql).

## Authentication and request

The complete Authorization header must equal `Bearer <CRON_SECRET>` exactly. The implementation checks buffer length and uses timing-safe equality. This is an internal shared secret, not a Supabase user JWT. Missing/unconfigured secret also returns 401. Keep it in a trusted scheduler/server environment.

Neither method consumes query parameters or request body. Operator-only example for an isolated configured environment:

```sh
curl --request POST "${TASKRO_ADMIN_ORIGIN}/api/internal/task-emails" \
  --header "Authorization: Bearer ${CRON_SECRET}"
```

Do not run this example against production merely to inspect the contract. The route's runtime limit is sixty seconds; provider requests have a seven-second timeout per attempt. There are no handler-defined CORS or cache headers.

## Configuration gates

`TASK_EMAIL_DELIVERY_ENABLED` must equal `true`. `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, and `RESEND_FROM_EMAIL` must be configured on the server. Sender verification and scheduler invocation are independent operational requirements.

## Batch processing

1. Claim at most five jobs through service-only `claim_task_emails`.
2. Render the template and submit to Resend using `Idempotency-Key: taskro-task-email/<job-id>`.
3. Acknowledge each claim through service-only `finish_task_email`, including the lease token and provider ID or sanitized failure reason.
4. Return aggregate counters after acknowledgement.

Current templates cover customer submission, customer assignment, available worker work, and admin submission alerts. Provider 400/404/422 are recorded as permanent failures by the helper; other HTTP failures or network/response problems follow queue handling. Consult the SQL lease/retry logic before changing schedule frequency or replaying jobs.

```json
{"accepted":2,"failed":1}
```

Both counters are integers from zero to five and total at most five claimed jobs. `accepted` means provider acceptance plus queue acknowledgement, not recipient inbox delivery. `{"accepted":0,"failed":0}` is a valid empty batch. A successful HTTP 200 with nonzero `failed` is partial delivery failure, not a fully successful send batch.

| HTTP | Body | Interpretation |
| --- | --- | --- |
| 401 | `{"error":"Unauthorized"}` | Missing, incorrect, or unconfigured internal secret |
| 503 | `{"error":"Email delivery is not configured"}` | Delivery gate/configuration missing |
| 503 | `{"error":"Email queue unavailable"}` | Claim or acknowledgement failed |

A late acknowledgement failure can yield 503 after earlier provider submissions. Do not blindly replay the whole workflow or manufacture a successful acknowledgement. Use job IDs, leases, and provider idempotency semantics, keeping recipient addresses and raw provider bodies out of public logs.

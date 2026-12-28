# Errors, retries, concurrency, and idempotency

## Error families

Taskro HTTP handlers generally return `{"error":"..."}`; Places 503 responses also include a machine-readable `code`. Empty preflight responses and framework failures do not use that envelope. There is no universal Taskro `requestId/message/code` wrapper to assume.

Supabase SDK calls expose `{data,error}`. PostgREST errors commonly carry `code`, `message`, `details`, and `hint`, but exact gateway/SQL-to-HTTP mappings should be verified against the deployed version. A SQLSTATE in the generated catalog is an observed source guard, not a hardcoded HTTP status mapping. Some functions can return business failure information in JSON while HTTP succeeds: inspect returned data, not just transport success.

| Failure | Client behavior |
| --- | --- |
| Invalid parameter / failed business prerequisite | Correct input or refresh workflow state; do not repeat unchanged |
| Expired session | Use supported refresh/re-authentication once, then restore the intended action |
| Forbidden row/membership | Verify ownership/audience/membership; never fall back to an administrator key |
| Stale version / competing claim | Reload the resource and show current state before another write |
| Temporary read/provider failure | Bounded retry with backoff and user-visible recovery |
| Ambiguous mutation timeout | Read authoritative state before deciding whether to retry |

## Concurrency

Where present, `p_expected_version` must come from the resource being modified. Task versions and TaskHero note versions are different counters. Do not increment a cached value and assume it matches the server. Claim contention, price changes, code replacement, blocking, and other actors can invalidate earlier screens.

## Idempotency

Do not invent a generic `Idempotency-Key` header for RPCs: these functions do not share one universal client idempotency contract. Specific chat sends use a client message identifier; the email worker uses a provider idempotency key per leased job. Those are separate mechanisms. Reusing a message identifier after editing the body can be rejected.

## Recovery and logging

Never log access/refresh tokens, completion codes, provider secrets, private media URLs, or raw identity evidence. Record sanitized operation names, account role, environment, task/job identifiers permitted by your private logging policy, timing, and error class. Do not paste private troubleshooting evidence into this public repository.

Completion codes have expiry and lockout behavior. Do not automatically retry guessed or incorrect codes. Repeated bad input is not a transient network failure.

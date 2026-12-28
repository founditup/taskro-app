# API authentication and authorization

## Credential types are not interchangeable

| Credential | Intended destination | Does not establish |
| --- | --- | --- |
| Supabase publishable project key | Supabase client `apikey` configuration | User identity or admin role |
| Supabase user access token | Authenticated PostgREST/RPC/Storage/Realtime access | Permission to every row or function |
| Firebase ID token | JSON body of the optional identity-exchange endpoint | Direct Supabase row access |
| Internal cron secret | Authorization header of task-email worker | Customer/worker session |
| Provider server keys | Trusted server-to-provider requests | Permission to expose them in a client |

Use the configured Supabase client for session refresh rather than building a second token cache. A refreshed session can still belong to the wrong app audience or an inactive profile. Administrative operations additionally require active membership; membership must be checked at the database boundary, not just by hiding controls.

## Calling an authenticated RPC

```sh
curl --request POST "${SUPABASE_URL}/rest/v1/rpc/task_completion_code_status" \
  --header "apikey: ${SUPABASE_PUBLISHABLE_KEY}" \
  --header "Authorization: Bearer ${USER_ACCESS_TOKEN}" \
  --header 'Content-Type: application/json' \
  --data '{"p_task_id":"11111111-1111-4111-8111-111111111111"}'
```

The UUID is synthetic. Use a task the account is permitted to inspect. A publishable key and a signed-in session do not bypass participant, version, assignment, payment, code, or RLS checks. A missing/invalid token may be rejected by the gateway before a function executes, so gateway errors need not match SQL business errors.

## Overloads and privilege evidence

The generated catalog preserves exact argument names and SQL defaults. Send the keys matching one overload; unknown keys can prevent PostgREST resolution. Omit a defaulted parameter to invoke its SQL default. Explicit null is a value and can fail guards or differ from omission.

`EXECUTE` evidence records grants observed in migrations; it does not prove deployed schema exposure or row access. The public Scalar RPC reference intentionally requires both headers even for demo functions with an observed anonymous grant. Service-only identity and email helpers are not included as client commands. Never move them into a mobile flow to work around permission failures.

See the [authorization design](../design/authorization.md) and [authentication handbook](../handbook/authentication.md) for account lifecycle and completion-code distinctions.

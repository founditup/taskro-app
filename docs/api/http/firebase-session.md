# POST /api/firebase/session

Exchange a freshly verified Firebase Google or Indian-phone identity for the Supabase session used by Taskro data access. This is an optional web identity bridge, not the email/password login endpoint, an admin provisioning API, or a task-completion OTP API.

Sources: [route](../../../apps/admin/app/api/firebase/session/route.ts), [identity validation](../../../apps/admin/lib/firebase-identity.ts), [client integration](../../../apps/mobile/src/features/firebase/INTEGRATION.md).

## Request contract

| Field / header | Required | Meaning |
| --- | --- | --- |
| JSON `idToken` | Yes | String of 40–12000 characters; verified by Firebase Admin |
| JSON `role` | Yes | Exactly `customer` or `hero` |
| JSON `name` | Conditional | Optional string; new accounts need a final trimmed 2–120 character name, falling back to the verified Firebase name |
| `Authorization` | No | Existing Supabase `Bearer` access token for intentional account linking |
| `Origin` | No | If supplied, must pass the route allowlist |

Extra body fields are ignored. Non-string `name` is ignored. Arrays, null, and non-object JSON are rejected. The route rejects declared Content-Length above 16000 and independently rejects decoded request text longer than 16000 characters; these are not identical byte-length checks. JSON is parsed from text without an explicit Content-Type gate, though integrations should send `application/json`.

```sh
curl 'https://taskro-admin.vercel.app/api/firebase/session' \
  --request POST \
  --header 'Content-Type: application/json' \
  --data '{"idToken":"REPLACE_WITH_FRESH_FIREBASE_ID_TOKEN_VALUE","role":"customer","name":"Example Customer"}'
```

For intentional linking, additionally supply `Authorization: Bearer <EXISTING_SUPABASE_ACCESS_TOKEN>`. Do not attach that token automatically from an unrelated account. Header extraction is case-insensitive for `Bearer`; a nonmatching header is treated as absent rather than rejected.

## Identity and account preconditions

Firebase provider must be `google.com` with verified email, or `phone` with a number matching `+91` and ten digits starting with 6–9. `auth_time` must be no more than ten minutes old and no more than sixty seconds in the future. A recent token refresh alone does not necessarily make an old authentication event recent.

The handler resolves identity ownership, validates optional linking, creates a customer/hero account only when appropriate, requires an active undeleted profile of the requested role, binds the identity, and exchanges an internal one-use verifier for a Supabase session. Google/phone credentials cannot elevate a profile into administrative membership.

## Success and error responses

Illustrative successful shape; none of these placeholders is a usable token:

```json
{
  "access_token":"SUPABASE_ACCESS_TOKEN_PLACEHOLDER",
  "refresh_token":"SUPABASE_REFRESH_TOKEN_PLACEHOLDER",
  "userId":"11111111-1111-4111-8111-111111111111",
  "expires_in":3600
}
```

`expires_in` comes from Supabase; 3600 is an illustration, not a fixed promise. Transfer session values directly into the supported client session mechanism. Never place them in logs, URLs, public issues, or committed fixtures.

| HTTP | Conditions / representative error | Recovery |
| --- | --- | --- |
| 400 | Invalid JSON/object; invalid role | Correct the request |
| 401 | Missing/invalid token length, expired linking session, caught verification/exchange exception | Reauthenticate or inspect the linking session; do not retry indefinitely |
| 403 | Disallowed Origin, inactive/deleted/unavailable account, audience mismatch | Use the correct app/account; review account status |
| 409 | Identity/email/phone ownership conflict or account/binding conflict | Use existing email/password and explicit account linking; reload before retrying |
| 413 | Declared/body text size exceeds limit | Reduce request size |
| 422 | New-account name unavailable or invalid length | Supply the full name |
| 503 | Feature disabled, missing server configuration, lookup or session generation unavailable | Operator/configuration diagnosis |

Errors use `{"error":"..."}`. Caught exceptions can return 401 even when the cause is not a malformed token; HTTP status alone is not a complete diagnosis. This handler is not one transaction: a failure can occur after earlier identity/account side effects. Reconcile/reload instead of assuming nothing changed.

## OPTIONS /api/firebase/session

Preflight has no body or token requirement. Accepted/absent Origin returns empty 204, while a rejected Origin returns empty 403. It advertises `POST, OPTIONS` and `Authorization, Content-Type`. Accepted-origin replies include `Cache-Control: no-store`, `Vary: Origin`, and an allow-origin header when Origin was supplied. Rejected-origin replies omit those headers.

The exact production allowlist is in the [HTTP reference](../../reference/http.md); this route additionally accepts both `http://localhost:<port>` and `http://127.0.0.1:<port>`.

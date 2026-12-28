# Taskro integration HTTP

[120-operation index](README.md) · [API handbook](../README.md) · [Error recovery](../errors-and-retries.md)

These operations are observed in checked-in code/migrations. They are not newly implemented endpoints or proof of live deployment/provider permissions. Examples below are source excerpts with application variables, not standalone requests with supplied credentials.

## OP-001 — Exchange a verified Firebase identity for a Supabase session

**POST `/api/firebase/session`**

**Access:** See named security schemes and endpoint-specific role checks.

### Inputs and behavior

Requires idToken in the JSON body and role customer or hero. Accepts Google sign-in with verified email or Indian phone sign-in; auth_time must be at most 600 seconds old and at most 60 seconds in the future. Optional Authorization: Bearer links to the current Supabase user and is checked only after identity lookup. A malformed/non-Bearer Authorization header is treated as absent. May create an account, bind identity, update profile phone/email, and issue tokens. Body fields other than idToken/role/name are ignored. Rejects content-length > 16000 or decoded request text length > 16000; content-type is not explicitly validated. No admin role is accepted.

### Result and recovery

200: Supabase access and refresh tokens for the matched active account. Cache-Control: no-store; Vary: Origin. Successful exchange does not confer admin permissions.
400: Invalid request (invalid JSON, null, array, or non-object); or Choose Get Help or TaskHero to continue (invalid role).
401: Firebase sign-in is required (idToken missing, wrong type, or outside 40–12000 characters); expired Supabase linking session; or caught sign-in/verification exception.
403: Origin not allowed; inactive, deleted, or unavailable Taskro account; or customer/hero role mismatch.
409: Identity/email/phone belongs to another account; existing account must be linked first; account creation, identity binding, phone update, or email connection conflict.
413: Request too large (declared content-length or decoded text length exceeds 16000).
422: Enter your full name to finish creating your account (new account name length outside 2–120).
503: Firebase sign-in disabled or server configuration missing; account lookup unavailable; or Supabase session generation/exchange unavailable.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../http/firebase-session.md)

### Source evidence

- [apps/admin/app/api/firebase/session/route.ts:1](../../../apps/admin/app/api/firebase/session/route.ts#L1)

## OP-002 — Check Firebase session CORS origin

**OPTIONS `/api/firebase/session`**

**Access:** No user bearer required by this handler; conditional origin/provider checks apply.

### Inputs and behavior

No body or authentication is checked. Same Origin allowlist as POST; absent Origin is accepted. Allowed responses advertise POST, OPTIONS and Authorization, Content-Type; Cache-Control: no-store; Vary: Origin. Access-Control-Allow-Origin is set only when Origin is supplied and allowed.

### Result and recovery

204: Origin accepted; empty response body.
403: Origin rejected; empty response body and no handler CORS headers.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../http/firebase-session.md)

### Source evidence

- [apps/admin/app/api/firebase/session/route.ts:1](../../../apps/admin/app/api/firebase/session/route.ts#L1)

## OP-003 — Geocode, autocomplete, or resolve a Google place

**GET `/api/places`**

**Access:** No user bearer required by this handler; conditional origin/provider checks apply.

### Inputs and behavior

No Supabase token is checked. Nonempty place_id takes precedence over mode and q. Otherwise mode=autocomplete chooses suggestions; all other mode values choose geocoding. q is trimmed and must have 3–200 characters only when place_id is absent/empty. Search is India scoped with a Coimbatore bias; details use languageCode=en and regionCode=IN. Upstream requests time out after 8 seconds. All handler responses use Cache-Control: no-store and Vary: Origin. Origin checks do not provide user authentication or rate limiting.

### Result and recovery

200: place_id returns one resolved place. Autocomplete returns up to five suggestions without coordinates. Geocoding returns up to five coordinate-bearing places, including an empty list for ZERO_RESULTS or filtered invalid results.
400: Invalid place (nonempty place_id fails validation); or Enter a place name (no place_id and trimmed q length outside 3–200).
403: Origin not allowed.
503: Missing server Google key, upstream denial, timeout, malformed upstream response, or invalid resolved details. code is present on every handler-defined 503.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../http/places.md)

### Source evidence

- [apps/admin/app/api/places/route.ts:1](../../../apps/admin/app/api/places/route.ts#L1)

## OP-004 — Deliver a queued task-email batch (internal cron)

**GET `/api/internal/task-emails`**

**Access:** See named security schemes and endpoint-specific role checks.

### Inputs and behavior

Side-effecting GET. Requires Authorization: Bearer <CRON_SECRET> (placeholder only), compared as an exact complete header using timingSafeEqual. Not a Supabase access token. Requires delivery enabled plus server Supabase and Resend configuration. Claims at most five jobs, sends through Resend, then acknowledges each job. The request has no consumed query parameters or body. Do not invoke from this reference.

### Result and recovery

200: Queue batch acknowledged. accepted counts provider acceptances, not inbox delivery; failed counts provider failures.
401: Unauthorized: missing, incorrect, or unconfigured cron shared secret.
503: Email delivery is not configured; or Email queue unavailable (claim or acknowledgement failed).

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../http/task-emails.md)

### Source evidence

- [apps/admin/app/api/internal/task-emails/route.ts:1](../../../apps/admin/app/api/internal/task-emails/route.ts#L1)

## OP-005 — Deliver a queued task-email batch (POST alias)

**POST `/api/internal/task-emails`**

**Access:** See named security schemes and endpoint-specific role checks.

### Inputs and behavior

Exact source alias POST = GET: same shared-secret authorization, configuration gates, side effects, and responses. No request body or query parameter is consumed. Authorization: Bearer <CRON_SECRET> is a placeholder only. Do not invoke from this reference.

### Result and recovery

200: Queue batch acknowledged. accepted counts provider acceptances, not inbox delivery; failed counts provider failures.
401: Unauthorized: missing, incorrect, or unconfigured cron shared secret.
503: Email delivery is not configured; or Email queue unavailable (claim or acknowledgement failed).

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../http/task-emails.md)

### Source evidence

- [apps/admin/app/api/internal/task-emails/route.ts:1](../../../apps/admin/app/api/internal/task-emails/route.ts#L1)

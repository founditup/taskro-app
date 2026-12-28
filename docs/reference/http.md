# HTTP route reference

Read-only, source-derived reference for the business handlers under `apps/admin/app/api`. The separate [documentation delivery guide](../api/http/documentation.md) covers the six read-only documentation route handlers. The exported `httpSpec` in `apps/admin/lib/documentation/openapi-http.ts` is OpenAPI 3.1 and plain JSON-compatible data for Scalar. Importing it performs no requests. The portal must disable request execution and credential entry; the spec alone cannot enforce Scalar UI settings. Reading this reference does not confirm a deployment, account authorization, payment settlement, email delivery, or launch readiness.

Server: `https://taskro-admin.vercel.app`, recorded in source. Deployment parity was not checked. No live requests were made and no environment files were read.

| Source under `apps/admin/app/` | Path | Explicit methods | Handler response statuses | Authentication |
| --- | --- | --- | --- | --- |
| `api/firebase/session/route.ts` | `/api/firebase/session` | POST | 200, 400, 401, 403, 409, 413, 422, 503 | Firebase ID token in JSON; optional Supabase bearer for linking |
| Same file | `/api/firebase/session` | OPTIONS | 204, 403 (both empty) | None |
| `api/places/route.ts` | `/api/places` | GET | 200, 400, 403, 503 | None; origin check only |
| `api/internal/task-emails/route.ts` | `/api/internal/task-emails` | GET, POST | 200, 401, 503 | Internal cron shared secret; not a Supabase JWT |

Business API coverage: **3/3 route files, 3 paths, 5/5 explicitly exported operations**, including the `POST = GET` email alias and explicit Firebase OPTIONS. Next.js supplies HEAD for GET and automatic OPTIONS where no OPTIONS handler exists; those framework behaviors are excluded from the explicit-operation count. Unsupported-method/framework errors and unhandled runtime failures do not have a stable JSON contract in these handlers. The older representative `/v1` endpoints in `docs/api-contracts.md` are design material and are not implemented routes in this inventory.

## Authentication and roles

`POST /api/firebase/session` reads a JSON object with required `idToken` (string, 40–12000 characters) and `role` (`customer` or `hero`). Optional `name` is used only for account creation: a string is trimmed, otherwise ignored, then the verified Firebase name is the fallback; the chosen name must contain 2–120 characters. Extra fields are ignored. The code parses text as JSON without requiring a Content-Type header, rejects declared Content-Length above 16000, and separately rejects decoded text longer than 16000 characters.

The Firebase helper accepts Google sign-in with verified email or phone sign-in with a valid Indian mobile number. `auth_time` must be no more than 600 seconds old or 60 seconds in the future. The server also requires Firebase sign-in enabled and its server configuration present. Missing/invalid token length returns 401, invalid role/JSON returns 400, unavailable configuration returns 503, and missing new-account name returns 422.

An optional `Authorization: Bearer <SUPABASE_ACCESS_TOKEN>` header links the Firebase identity to the currently signed-in Supabase account. This is placeholder text only. Without it, the route can still sign in or create a customer/hero account. A header that does not match the case-insensitive `Bearer (.+)` extraction is treated as absent. An extracted token is validated with Supabase `getUser` after Firebase verification and identity lookup. Linking conflicts and account creation/binding conflicts return 409. The account must have an active, undeleted profile whose role matches the request; otherwise 403. This endpoint does not sign in admins or grant admin membership.

Success is `{ access_token, refresh_token, userId, expires_in }`. These are sensitive session outputs; no real tokens or account identifiers are included in examples. The exchange can create accounts, bind identities, update contact details, and generate sessions. Caught exceptions return 401 even when the underlying exception is not a token error. Handler errors use `{ error: string }`, not the older proposed general error envelope.

## Origins and preflight

Firebase and places accept absent Origin and these exact origins:

- `https://taskroapp-eta.vercel.app`
- `https://taskro-app.vercel.app`
- `https://taskro-taskheroes.vercel.app`
- `https://taskro.co.in`
- `https://www.taskro.co.in`
- `https://taskro-admin.vercel.app`

Firebase also accepts `http://localhost:<port>` and `http://127.0.0.1:<port>`. Places accepts only the localhost form. Rejected origins receive 403. Origin allowlisting is not user authentication.

Firebase OPTIONS explicitly returns 204 for accepted/absent Origin or an empty 403 for rejected Origin. Allowed responses advertise `POST, OPTIONS` and `Authorization, Content-Type`. Firebase accepted-origin replies use `Cache-Control: no-store` and `Vary: Origin`, with Access-Control-Allow-Origin when an Origin was supplied. Its rejected-origin responses omit those headers. Places sets `Cache-Control: no-store` and `Vary: Origin` on all handler replies; it has no custom OPTIONS handler.

## Places lookup

`GET /api/places` uses three optional query parameters, with conditional requirements:

| Parameter | Actual behavior |
| --- | --- |
| `place_id` | Nonempty value selects details and must match `^[A-Za-z0-9_=-]{5,512}$`; takes precedence over `q` and `mode`. Empty value behaves as absent. |
| `q` | Required when `place_id` is absent/empty; trimmed length 3–200. Ignored for details. |
| `mode` | Exactly `autocomplete` selects suggestions when no place ID is present. Every other value, including absence, selects geocoding. |

Details return `{ place: { id, label, address, latitude, longitude } }`. Autocomplete returns `{ places: [{ id, label, address }] }` without coordinates; geocoding returns the same array shape with latitude/longitude. Lists contain at most five results and can be empty. Valid coordinate ranges are −90…90 latitude and −180…180 longitude. Search is scoped to India with a Coimbatore bias; details request English and region IN. Provider requests have an eight-second timeout.

Invalid place ID or missing/invalid query returns 400. Missing server Google configuration returns 503 with `GOOGLE_SERVER_KEY_MISSING`; upstream denial returns 503 with `GOOGLE_LOOKUP_DENIED`; timeouts, network errors, invalid details, and caught upstream-response errors return 503 with `GOOGLE_LOOKUP_UNAVAILABLE`. These errors include both `error` and `code`. The server Google key is never returned to clients. This handler does not authenticate Supabase users.

## Internal email worker

`GET /api/internal/task-emails` and its exact `POST = GET` alias both send emails. Neither consumes body or query parameters. The complete Authorization header is compared against `Bearer <CRON_SECRET>` using a length check and timing-safe equality. This is a shared-secret placeholder, not a user token. Never put an actual secret in the portal.

Missing, incorrect, or unconfigured shared secret returns 401. Disabled delivery or missing server Supabase/Resend configuration returns 503. The helper claims at most five jobs through `claim_task_emails`, submits messages to Resend with per-job idempotency keys, and acknowledges each through `finish_task_email`. Claim/acknowledgement errors return 503. Provider failures can instead produce a successful 200 batch response with a nonzero `failed` counter.

Success is `{ accepted: number, failed: number }`. Counters are integers for at most five claimed jobs in total. `accepted` means provider acceptance and successful queue acknowledgement, not confirmed delivery to an inbox. A later queue failure can return 503 after earlier jobs have already been submitted. The worker has no handler-defined CORS or cache headers. Do not execute it from a reference UI.

## Demo, payment, and coverage gaps

There are **no demo or payment `route.ts` files under `apps/admin/app`** in the current tree, so the OpenAPI document does not invent those endpoints.

The existing `/demo` is a client-rendered page (`apps/admin/app/demo/page.tsx`) embedding the customer-hosted `/demo/admin` page and linking `/demo/get-help` and `/demo/taskhero` across the customer/TaskHero origins. These are **isolated sample workflows**, not production bookings or payment confirmations. It accepts a `session` query string or remembered local sample-session value, validates its shape, and passes it to the embedded page. It does not enforce sample expiry itself. `apps/admin/components/demo-requests.tsx` labels samples as available for **24 hours**, models each room with `expires_at`, and uses Supabase `admin_demo_requests`, `read_demo_room`, and version-checked `update_demo_room`. The client files do not establish server expiry enforcement; see database/RPC documentation for the authoritative policy. No admin HTTP demo-create/update/expiry contract is present here.

The payment UI (`apps/admin/components/offline-payments.tsx`) uses Supabase queries, storage uploads, `admin_save_offline_payment_settings`, and `admin_record_offline_payment` directly. It does not call an admin Next.js payment handler. A receipt or uploaded QR does not confirm payment; recording requires the finance workflow and database checks. No payment gateway, capture/refund HTTP endpoint, or webhook is added to this spec. RPC contracts, permissions, storage rules, and external provider APIs belong to their separate references.

This inventory covers local handlers only. It does not establish that production matches the checkout, validate provider configuration, inspect live data, or prove end-to-end booking/payment delivery. Refresh the inventory when handlers change; there are currently no uncovered explicit handlers within the stated scope.

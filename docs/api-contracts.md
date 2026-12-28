# API and service contracts

Use HTTPS JSON under `/v1`; OAuth/OIDC access tokens; cursor pagination; UTC timestamps with offsets; integer minor-unit money; `Idempotency-Key` on mutations; `If-Match`/version on task transitions; and a standard error envelope `{code,message,retryable,requestId,details?}`. Never trust a client-supplied actor, price, permission, or lifecycle state.

| Area | Representative endpoints | Notes |
|---|---|---|
| Auth/users | `POST /auth/sessions`, `GET/PATCH /me`, `/addresses` | Provider identity linked to internal user; account-state checks |
| Tasks | `POST /tasks`, `GET /tasks/:id`, `POST /tasks/:id/transitions`, `/timeline`, `/rebook` | Commands use idempotency + optimistic concurrency |
| Quotes/matching | `POST /tasks/:id/quotes`, `/quotes/:id/accept`, `/match`, `/assignments/:id/accept` | Expiring offers and atomic winner selection |
| Pricing | `POST /pricing/quotes` | Signed/effective-dated quote with itemized components |
| Payments | `/payment-intents`, `/capture`, `/refunds`, `/wallet`, `/payouts` | Provider webhooks verified, replay-safe, reconciled |
| Execution | `/location-events`, `/waiting-sessions`, `/checklist`, `/proof` | Signed upload then metadata submit; content scanning |
| Communication | `/tasks/:id/messages`, `/notifications` | Task membership enforced; contact details redacted |
| Trust | `/ratings`, `/reports`, `/disputes`, `/support-tickets`, `/sos` | Safety route is highly available and prioritized |
| Hero | `/hero/availability`, `/task-feed`, `/earnings`, `/kyc` | Eligibility checked server-side |
| Admin | `/admin/tasks`, `/users`, `/pricing-rules`, `/categories`, `/audit` | Permission + reason + audit for every mutation |

Service interfaces in `contracts.ts` are transport-independent and return typed results. API handlers authenticate, validate, authorize, call one application service, and map errors. Services own transactions and policy; repositories own persistence; provider adapters own retries and external formats. Webhooks acknowledge only after durable receipt and process asynchronously.

Events should use a versioned envelope: `eventId`, `eventType`, `schemaVersion`, `aggregateId`, `aggregateVersion`, `occurredAt`, `traceId`, and redacted payload. Consumers must ignore known duplicates and quarantine unknown incompatible versions.

Requirements: REF-15–20, REF-34–45, REF-53–65, REF-80–84.

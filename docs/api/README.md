<p align="center"><img src="../../apps/mobile/assets/brand/taskro-logo.png" alt="Taskro — You task, we take care" width="300"></p>

# Taskro API integration handbook

This handbook documents the implemented integration surfaces, including request construction, authorization, response handling, and cross-workspace prerequisites. All examples use synthetic identifiers or placeholders. They describe shapes, not live account credentials, valid task fixtures, or a promise that an operation will succeed.

## 120-operation catalog

[Browse the complete numbered catalog](operations/README.md) or [download its JSON inventory](operations/catalog.json). This curated edition contains **5 Taskro HTTP + 34 RPC + 55 direct record + 7 Auth + 19 Storage operations**. Each is a unique method/path template observed in source. The count excludes documentation delivery, local SDK helpers, repeated callers, query variants, RPC overloads, and framework-generated methods. Source presence is distinct from live production verification.

## Choose the correct API layer

| Surface | Base / entry | Purpose |
| --- | --- | --- |
| Taskro HTTP | `https://taskro-admin.vercel.app/api` | Firebase session exchange, Google place lookup, protected email worker |
| Database RPC | `https://<PROJECT_REF>.supabase.co/rest/v1/rpc` | Transactional task, pricing, approval, worker, completion, and administrative commands |
| Supabase table API | `/rest/v1/<resource>` on your project | Permitted record queries and selected writes, subject to grants/RLS |
| Supabase Auth SDK | Configured project's Auth service | Email/password sessions, refresh, recovery, identity state |
| Supabase Storage SDK | Configured project's Storage service | Authorized media upload/download and signed URLs |
| Realtime | Supabase channels | Change subscriptions and call signaling; not a durable replacement for reads |
| Public documentation | Admin `/docs/*` and `/llms.txt` | Read-only guides and OpenAPI documents |

There is no custom Taskro `/v1/tasks` HTTP service, automatic gateway capture endpoint, payment webhook, or general-purpose gRPC service in the current HTTP handler inventory. Booking and financial commands described here are database RPCs or permitted SDK operations.

## HTTP endpoint guides

- [POST /api/firebase/session and OPTIONS preflight](http/firebase-session.md)
- [GET /api/places: autocomplete, details, and geocoding](http/places.md)
- [GET/POST /api/internal/task-emails](http/task-emails.md)
- [Documentation delivery endpoints](http/documentation.md)

The business HTTP surface has **3 paths / 5 explicit operations**. Documentation delivery adds **6 paths / 6 explicit GET operations**, for **9 route files / 11 explicit operations** across the current Next.js route handlers. Pages and framework-generated HEAD/OPTIONS behavior are not counted as explicit handlers.

## Database commands

[Browse the per-RPC catalog](rpc/README.md): **34 paths / 35 authenticated signatures**, including the two settings overloads. Each page includes parameter/default tables, shape-only cURL and JavaScript examples, return-type boundaries, observed guards, role/grant evidence, and source/call-site links.

The [full migration-derived reference](../reference/supabase-rpc.md) additionally inventories direct table usage, storage buckets, Realtime call sites, excluded service-only functions, and generation limits. Argument requiredness does not imply null is accepted by business validation. Source signatures do not establish remote migration parity.

## Focused resource sheets

[Open the 81 resource reference sheets](resources/README.md) for source-observed record, Auth and Storage operations. Each has input/projection/filter observations, every linked source call site, response semantics, context, recovery behavior and suggested acceptance procedures. These supplement the existing 120-operation catalog; they do not increase the number of implemented endpoints.

## Integration essentials

- [Authentication, roles, and credential handling](authentication.md)
- [Errors, retries, concurrency, and idempotency](errors-and-retries.md)
- [Business results and response interpretation](response-contracts.md)
- [Table, Storage, Auth, and Realtime access](supabase-surfaces.md)
- [End-to-end API workflow recipes](workflows.md)
- [Contract changes and maintenance](maintenance.md)

Published Scalar references: [HTTP](https://taskro-admin.vercel.app/docs/api), [RPC](https://taskro-admin.vercel.app/docs/rpc). Request execution is disabled in the public reference. Use an isolated project and independently authorized accounts for integration testing.

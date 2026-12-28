<p align="center"><img src="apps/mobile/assets/brand/taskro-logo.png" alt="Taskro — You task, we take care" width="300"></p>

# Taskro

**A local task marketplace connecting customers, TaskHeroes, and operations teams.**

Taskro supports everyday work such as pickup and drop, shopping, personal assistance, and custom tasks. Get Help is the customer application; TaskHero is a separate worker application; the admin console controls review, pricing, operational oversight, and content. The current product targets Indian users, with Coimbatore as the primary service focus and INR amounts throughout the booking experience.

[Product documentation](https://taskro-admin.vercel.app/docs) · [HTTP API reference](https://taskro-admin.vercel.app/docs/api) · [Supabase RPC reference](https://taskro-admin.vercel.app/docs/rpc) · [Documentation index](docs/README.md)

## Contents

- [Workspaces and architecture](#application-workspaces)
- [Booking journey](#core-booking-journey)
- [Setup](#start-locally) and [builds](#checks-and-builds)
- [Documentation map](#project-handbook)
- [Customer](#customer-experience-in-detail), [TaskHero](#taskhero-experience-in-detail) and [admin](#admin-and-super-admin-experience)
- [Repository structure](#repository-structure)
- [120-operation API documentation](#api-documentation-map)
- [Concurrency](#state-concurrency-and-safe-retries), [authentication](#authentication-and-recovery-configuration), [media](#media-privacy-and-communication), [maps](#maps-and-location-behavior) and [money](#money-units-and-operational-evidence)
- [Verification](#verification-matrix), [maintenance](#documentation-generation-and-maintenance) and [investigation playbooks](#operational-investigation-routes)
- [Implementation boundaries](#implementation-boundaries)

## Application workspaces

| Workspace | Purpose | Main implementation |
| --- | --- | --- |
| Get Help | Customer discovery, task requests, pricing responses, tracking, communication | `apps/mobile` |
| TaskHero | Worker onboarding, availability, discovery, assignment, proof, completion | `apps/taskhero`, shared features in `apps/mobile/src` |
| Admin | Membership-protected operations, categories, pricing, payments, CMS, documentation | `apps/admin` |
| Domain | Shared schemas, contracts, permissions, and lifecycle model | `packages/domain` |
| Maps | Shared map presentation and coordinate/link utilities | `packages/maps` |
| Database | PostgreSQL migrations, grants, RLS policies, RPCs, and integration fixtures | `supabase` |

```mermaid
flowchart LR
  Customer[Get Help / Expo] --> Supabase[Supabase Auth + PostgreSQL + Storage]
  Hero[TaskHero / Expo] --> Supabase
  Admin[Admin / Next.js] --> Supabase
  Customer --> Routes[Next.js server endpoints]
  Hero --> Routes
  Routes --> Google[Google Places / Geocoding]
  Routes --> Firebase[Firebase identity verification]
  Routes --> Email[Email outbox delivery]
```

## Core booking journey

1. A customer chooses a service, provides a title and description, selects the required stops, and reviews the request. Media, timing, helper requirements, and a budget can supplement the brief.
2. Operations reviews the submitted task. Pricing questions and offers remain separate from approval; customer acceptance records the agreed price.
3. Cash and manual UPI follow different release prerequisites. UPI requests await independently verified receipt before dispatch; this is not automatic payment-gateway capture.
4. An eligible online TaskHero reviews available work and claims an unassigned request. The database resolves competing claims and rejects stale or unauthorized actions.
5. The assigned TaskHero progresses the work, adds separate work notes, and submits required checklist/proof material.
6. The customer reviews the work and generates an in-app completion code. Successful server verification completes the task; completion does not itself settle a payout.

Task chat and accepted direct connections support communication. Voice/video calling uses direct WebRTC without TURN, so connection success depends on the network and platform. See [communication](docs/modules/communication.md) for the boundaries.

## Technology

- Expo Router, React Native, React, and TypeScript for the two app audiences.
- Next.js for the admin workspace, selected HTTP endpoints, and the public documentation portal.
- Supabase Auth, PostgreSQL, RLS, Storage, and Realtime for identity and shared state.
- Optional Firebase Google/phone identity on the implemented web integration, exchanged into Supabase sessions.
- Google Maps rendering and server-side Places/Geocoding lookup in the active map flow; legacy providers remain in source.
- Self-hosted Scalar for OpenAPI 3.1 references; Markdown guides have raw exports and an `llms.txt` index.

## Start locally

Use **Node.js 22.13 or newer** and npm. Native compilation additionally requires the appropriate Android or Apple toolchain.

```sh
npm ci
cp apps/admin/.env.example apps/admin/.env.local
cp apps/mobile/.env.example apps/mobile/.env.local
cp apps/taskhero/.env.example apps/taskhero/.env.local
```

Configure Supabase and the required providers using [environment configuration](docs/development/environment.md). Templates are starting points; they do not provision accounts, apply migrations, configure provider allowlists, or supply private credentials.

```sh
npm run dev:admin
npm run dev:mobile
npm run dev:taskhero
```

Run each development command in its own terminal. Expo prints the current development URL and port. Get Help and TaskHero are separate applications, even though they share implementation modules.

For an isolated local database, read [database development](docs/development/database.md) before running reset or migration commands. Demo routes use sample state; a demo submission is not evidence of a live marketplace order.

## Checks and builds

```sh
npm run typecheck
npm test
npm run build -w taskro-admin
npm run build:web -w @taskro/mobile
npm run build:web -w @taskro/taskhero
npm run docs:check
```

Workspace commands can skip packages without a matching script. Consult the [testing guide](docs/development/testing.md) for targeted checks, SQL fixtures, and native acceptance requirements. The admin build prepares the pinned Scalar browser assets; generated assets and builds are excluded from Git.

## Project handbook

[**Explore the 120-operation API catalog**](docs/api/operations/README.md) — source-backed HTTP, RPC, record, authentication, and media operations, with access requirements, inputs, results, and source evidence.

For endpoint-by-endpoint parameters, request examples, return boundaries, access evidence, and error recovery, see the [detailed API handbook](docs/api/README.md) and [RPC endpoint catalog](docs/api/rpc/README.md). Regenerate contracts and endpoint guides with `npm run docs:generate`.

| Topic | Documentation |
| --- | --- |
| User and worker workflows | [Get Help](docs/handbook/customer.md), [TaskHero](docs/handbook/taskhero.md) |
| Operations and access | [Admin guide](docs/handbook/admin.md), [authorization](docs/design/authorization.md) |
| System boundaries | [Architecture](docs/design/system-overview.md), [data lifecycle](docs/design/data-lifecycle.md) |
| Feature implementation | [Module catalog](docs/modules/README.md) |
| Setup and maintenance | [Developer setup](docs/development/setup.md), [repository map](docs/development/repository-map.md) |
| Production operations | [Deployment](docs/operations/deployment.md), [incident triage](docs/operations/incident-triage.md) |
| API maintenance | [Reference maintenance](docs/reference/README.md) |
| Contribution and security | [Contributing](CONTRIBUTING.md), [security policy](SECURITY.md) |

## Navigation by responsibility

| Reader | Start here | Next reference |
| --- | --- | --- |
| Product owner reviewing the experience | [Customer handbook](docs/handbook/customer.md), [worker handbook](docs/handbook/taskhero.md) | [Booking sequence](docs/design/booking-sequence.md) |
| Frontend contributor | [Local setup](docs/development/setup.md), [repository map](docs/development/repository-map.md) | [Feature modules](docs/modules/README.md) |
| API integrator | [Integration handbook](docs/api/README.md) | [120-operation catalog](docs/api/operations/README.md), [resource sheets](docs/api/resources/README.md) |
| Database contributor | [Database development](docs/development/database.md) | [RPC reference](docs/reference/supabase-rpc.md), migration fixtures |
| Operations/support | [Admin handbook](docs/handbook/admin.md) | [Investigation playbooks](docs/playbooks/README.md) |
| Finance reviewer | [Manual UPI and cash](docs/handbook/payments.md) | [Receipt reconciliation](docs/playbooks/finance-receipt-reconciliation.md) |
| Release maintainer | [Deployment runbook](docs/operations/deployment.md) | [Acceptance matrix](docs/operations/acceptance-matrix.md) |

## Customer experience in detail

Get Help separates discovery, request construction and operational confirmation. Category selection should lead to the task flow with the relevant task context. A request can include a brief, ordered locations, timing, helper/vehicle requirements, a suggested budget and supported media. Review the actual data before submitting; a category tap alone is not an order.

After submission, the customer follows the current pricing and approval conversation. A price offer can be accepted, rejected or questioned as permitted by its state. The accepted price is distinct from operational approval and, for manual UPI, confirmed receipt. The customer should see the actual task state rather than a generic success message that implies assignment prematurely.

Once assigned, communication and tracking follow the permitted task relationship. The customer reviews required work evidence before generating the completion code. The code verifies task completion; it is not a payment or payout instruction.

Useful implementation references:

- [Customer feature module](docs/modules/booking.md): brief, requirements, scheduling, media and review boundaries.
- [Request investigation](docs/playbooks/customer-order-investigation.md): distinguish a draft/demo from a submitted live record.
- [Google address selection](docs/api/http/places.md): autocomplete, selected-place resolution and coordinate validation.
- [Customer handbook](docs/handbook/customer.md): the current user-facing journey.

## TaskHero experience in detail

TaskHero has a separate app audience and route tree. It reuses shared implementation, while preserving its own entry, account, navigation and build configuration. Worker profile, online availability, saved work base and current location are related inputs; none should be treated as an unconditional permission to claim every request.

The worker reviews dispatchable work, including the brief, stop order, timing, requirements and price. Discovery does not reserve a task. The database claim command resolves availability and competing workers against the current state. A losing claim must refresh instead of overwriting the winner.

Assigned work has its own progress, checklist, proof and work-note responsibilities. Notes remain separate from customer-authored intent. Optional KYC evidence and reviewed badges do not imply that every worker must upload Aadhaar/PAN before working in the current flow. Earnings and wallet views describe recorded data, not guaranteed external settlement.

See [worker operations](docs/modules/worker-operations.md), [dispatch investigation](docs/playbooks/worker-dispatch-investigation.md), and the [claim API](docs/api/rpc/claim_task.md) before changing worker eligibility or handoff behavior.

## Admin and Super Admin experience

Admin is a membership-protected operational workspace. The ordinary Auth identity, active Taskro profile and active administrative membership are separate prerequisites. A customer or worker signup cannot grant administrative access through metadata.

The current admin experience covers task review, pricing conversation, approval, supported provider/category changes, optional identity-evidence review, support records, receiving instructions, manual receipt confirmation and home content editing. Capabilities are not uniform across every membership:

| Operational action | Membership boundary in the current handbook |
| --- | --- |
| Offer a price or ask a pricing question | Operations, Finance, Super Admin |
| Approve reviewed tasks | Operations, Super Admin |
| Publish company receiving instructions | Operations, Finance, Super Admin |
| Record independently received manual payment | Finance, Super Admin |
| Review optional worker KYC evidence | KYC, Operations, Super Admin |
| Review providers or edit categories | Operations, Super Admin |
| Update support ticket status | Support, Operations, Super Admin |

This is a navigational summary. Current RPC checks, grants and RLS remain authoritative, including workflow prerequisites for privileged callers. Read the [admin handbook](docs/handbook/admin.md) and [authorization design](docs/design/authorization.md) for details.

## Repository structure

```text
apps/
  admin/                  Next.js admin, integration handlers and public docs
  mobile/                 Get Help routes and shared customer/worker features
  taskhero/               Separate worker routes and application configuration
packages/
  domain/                 Shared types, schemas, permissions and lifecycle model
  maps/                   Shared map, coordinate and link utilities
supabase/
  migrations/             Ordered schema, grants, RLS and RPC definitions
  tests/                  SQL workflow, policy and concurrency fixtures
  rollbacks/              Feature-specific rollback fixtures where provided
docs/
  handbook/               Current product and implementation guides
  design/                 Architecture, booking sequence and trust boundaries
  development/            Setup, environment, database and testing guides
  modules/                Feature-specific responsibilities and recovery notes
  operations/             Deployment, triage, notifications and acceptance
  playbooks/              Focused cross-workspace investigation procedures
  api/                    HTTP, RPC, managed-service and per-operation references
  reference/              Source inventories and documentation maintenance
scripts/
  lib/                    Source analysis used by documentation generation
  tests/                  Documentation/source-inventory regression checks
.github/                  Contribution and issue templates
```

The worker app's small route wrappers can point to shared modules under `apps/mobile/src`. Locate that implementation before creating duplicate logic. Folder size or the number of route wrappers is not a measure of independent backend services.

## API documentation map

The API documentation describes several boundaries, rather than pretending every capability is a custom HTTP endpoint. Use the layer that owns the operation:

| Interface | Count in the curated operational catalog | Scope |
| --- | ---: | --- |
| Taskro integration HTTP | 5 | Firebase exchange/preflight, Google lookup and internal email GET/POST |
| Transactional database commands | 34 | Named RPC paths, with 35 retained authenticated signatures |
| Direct record operations | 55 | Source-observed PostgREST reads/writes and their filters |
| Authentication | 7 | Managed Auth requests used by the application |
| Media/object storage | 19 | Source-observed upload, signed access, metadata, download and removal |
| **Total** | **120** | Unique method/path templates in the curated edition |

Separate [documentation-delivery endpoints](docs/api/http/documentation.md), local SDK helpers and additional provider capabilities do not inflate this count. Different query filters, app audiences or RPC overloads are not counted as new wire operations.

The [81 resource reference sheets](docs/api/resources/README.md) provide focused pages for record, Auth and Storage operations. They add observed inputs/projections/predicates, all linked source call sites, result handling and suggested acceptance cases. Existing [RPC pages](docs/api/rpc/README.md) preserve exact named arguments, SQL defaults, guards, signature histories and synthetic cURL/JavaScript shapes.

Source-backed documentation is not a claim that every remote provider, user role or migration has passed live acceptance. Unknown composite/JSON response structure remains labeled rather than being replaced with fabricated DTOs. Read [response interpretation](docs/api/response-contracts.md) before building a client around a result.

## State, concurrency and safe retries

The database is the authority for sensitive multi-step transitions. Expected versions, locks, ownership and workflow prerequisites prevent one actor's stale screen from silently replacing another actor's update. Task versions, work-note versions, receiving-settings versions and demo-room versions are different counters.

A timeout after a mutation does not establish that nothing happened. Reload the authorized record before repeating a claim, price response, receipt confirmation or status transition. The application does not expose one universal idempotency header for all RPCs; specific message and email paths have their own identifiers and recovery behavior.

A notification is a prompt to inspect state, not a task reservation or a successful payment. Realtime updates should complement persisted reads; a reconnect may require history reload. See [errors and retries](docs/api/errors-and-retries.md) and [API workflow recipes](docs/api/workflows.md).

## Authentication and recovery configuration

Email/password login uses the supported Supabase session mechanism. Public project configuration identifies the service, while user sessions, active profiles, memberships and RLS determine access. Optional Firebase web identity exchange verifies the external identity and creates/links the intended Supabase session without granting administrative membership.

Recovery involves approved redirects, provider configuration, mail delivery and a valid recovery session. A submitted recovery form does not prove the message reached an inbox. Account switching must clear stale feature data/listeners; an old conversation or chart must not remain attached to the next user's session.

Task completion codes are a different domain feature. They are customer-visible, task-specific database operations with expiry/rate/lockout rules; they are not Firebase login SMS OTPs. Use the [account recovery playbook](docs/playbooks/authentication-and-account-recovery.md) when these layers are confused.

## Media, privacy and communication

Private task, proof, chat, identity and finance media have different bucket/path and reader requirements. An uploaded object and its application metadata are separate writes. A partial failure can leave one without the other, so retry and cleanup must follow the owning feature rather than a blanket delete/reupload strategy.

Signed URLs expire and behave as temporary bearer access. Keep stable object identifiers in records and request fresh authorized access when required. Do not make a private bucket public to fix an expired or denied image. Avatar presentation and published company QR have their own access purposes.

Task conversations and accepted direct connections are distinct relationships. Blocking or a changed task relationship must be respected by messaging, media and call signaling. Direct WebRTC uses STUN without TURN in the current product; permissions, WebView/browser behavior and restrictive networks affect whether media connects.

See the [communication module](docs/modules/communication.md), [data lifecycle](docs/design/data-lifecycle.md) and [chat/media playbook](docs/playbooks/chat-and-media-recovery.md).

## Maps and location behavior

The active map flow uses Google rendering and a separate server-side Places/Geocoding lookup. Historical provider names and legacy modules remain in source; a filename alone does not establish which integration is active.

An address suggestion must be resolved to valid coordinates before it becomes a task stop. Preserve stop order and its address/pin relationship across customer, worker and admin views. A visible map does not establish that autocomplete is configured; successful suggestions do not establish native hosted-page reachability.

Foreground worker sharing is explicit and task-linked. A saved coordinate can be stale, and nearby distance calculations are not driving-time or live-traffic promises. Read [map setup](apps/mobile/src/features/maps/GOOGLE_SETUP.md) and the [maps module](docs/modules/maps.md) before changing API restrictions, map hosts or address behavior.

## Money, units and operational evidence

Financial database values use integer paise. UI rupee display, accepted quote amounts, manual receipt confirmation, wallet/ledger totals and actual bank settlement represent different data and events. Avoid double conversion and unsafe integer assumptions when moving between them.

For manual UPI, publish only approved company receiving details. An uploaded QR, payer screenshot or payment-app launch does not prove receipt. The authorized finance workflow must independently reconcile amount/reference/evidence before recording settlement and releasing eligible work.

Cash, refunds, payouts and reconciliation have their own operational requirements. Do not infer automatic money movement from schema support or a displayed wallet amount. The [finance receipt playbook](docs/playbooks/finance-receipt-reconciliation.md) explains the current evidence boundary.

## Verification matrix

| Change | Minimum relevant verification | Evidence still needed separately |
| --- | --- | --- |
| Handbook/reference edit | File links, generated drift and documentation tests | Accuracy of changed narrative and live publication destination |
| Shared customer/worker feature | Targeted tests and both audience type checks | Cross-account workflow and device behavior |
| Admin mutation | Role/validation/version tests and admin build | Deployed membership, grants and migration parity |
| Database function/policy | Inspected isolated SQL fixtures and unauthorized-actor cases | Production migration/restore acceptance |
| Map integration | Provider helper tests, selected-place validation | Key restrictions, origin and native host access |
| Chat/call behavior | Access/lifecycle/reconnect tests | Permission handling and real network/device acceptance |
| Manual payment | Amount/version/duplicate/role checks | Independent receipt and reconciliation evidence |

Do not run every SQL fixture blindly. Concurrency tests need coordinated sessions, and reset/rollback fixtures must stay in disposable environments. See [testing strategy](docs/development/testing.md) and the [release checklist](docs/handbook/releases-testing.md).

## Documentation generation and maintenance

```sh
npm run docs:generate
npm run docs:check
node --test apps/admin/tests/documentation.test.cjs
```

Generation refreshes the source-derived RPC inventory, per-RPC guides, operational catalog and resource sheets in dependency order. Checks detect broken local file links, missing/stale generated artifacts, source-inventory regressions and mismatched examples. They do not execute production commands or certify external-provider availability.

When a function signature, query, grant, body field or return interpretation changes, update the owning implementation and relevant guide, regenerate, review the diff and run the applicable checks. Keep handbook Markdown synchronized with the live portal's inline guide registry. GitHub source updates and live portal deployments are separate publication steps.

## Operational investigation routes

- **An order is missing in admin:** [trace the actual submission](docs/playbooks/customer-order-investigation.md), beginning with demo/live context and the task identifier.
- **A worker cannot see released work:** [trace eligibility and dispatch](docs/playbooks/worker-dispatch-investigation.md), including approval/payment/expiry/assignment.
- **Payment evidence and task state disagree:** [reconcile independently](docs/playbooks/finance-receipt-reconciliation.md) before recording or replaying a receipt.
- **History or an attachment disappeared:** [separate relationship, record and Storage failures](docs/playbooks/chat-and-media-recovery.md).
- **Login/recovery enters the wrong audience:** [trace the identity and redirect layers](docs/playbooks/authentication-and-account-recovery.md).

Capture sanitized evidence privately, repair the narrow failure, and record the actual acceptance outcome. Never broaden RLS, expose service credentials or invent financial records merely to remove an error message.

## Release and collaboration expectations

A useful pull request explains the concrete behavior change, affected audiences, data/access implications and checks actually performed. Use the [pull request template](.github/PULL_REQUEST_TEMPLATE.md), [bug report template](.github/ISSUE_TEMPLATE/bug_report.md) and [feature request template](.github/ISSUE_TEMPLATE/feature_request.md).

Record source commit, environment, migration/configuration state and destination for releases. Application rollback is not database rollback; compatibility must be checked before promotion or recovery. A web export cannot substitute for native signing, permission, deep-link or device acceptance.

The repository does not publish account credentials or signing material. Private operational evidence, environment files, generated deployment copies and customer exports stay outside Git. Report security issues privately using the [security policy](SECURITY.md), rather than attaching exploitable details or sensitive customer data to a public issue.

## Implementation boundaries

This repository contains implemented workflows, historical design notes, demo screens, and provider integrations with different readiness levels. The current handbook and latest migrations take precedence over older aspirational documents. A model, table, route, or successful build does not establish that an external provider or native release is operational.

In particular, automated payouts/refunds, reliable closed-app push, universal direct-call connectivity, and native Firebase social/phone parity must not be inferred from the schema or web behavior. Real receiving details, deployment secrets, provider restrictions, migration parity, and device acceptance remain environment responsibilities. See the [release checklist](docs/handbook/releases-testing.md).

Do not commit passwords, service-role keys, environment files, private account reports, customer exports, or mobile signing material. No project-wide open-source license is declared; public repository visibility alone does not grant an additional license to the application or assets.

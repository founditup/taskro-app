<p align="center"><img src="apps/mobile/assets/brand/taskro-logo.png" alt="Taskro — You task, we take care" width="300"></p>

# Taskro

**A local task marketplace connecting customers, TaskHeroes, and operations teams.**

Taskro supports everyday work such as pickup and drop, shopping, personal assistance, and custom tasks. Get Help is the customer application; TaskHero is a separate worker application; the admin console controls review, pricing, operational oversight, and content. The current product targets Indian users, with Coimbatore as the primary service focus and INR amounts throughout the booking experience.

[Product documentation](https://taskro-admin.vercel.app/docs) · [HTTP API reference](https://taskro-admin.vercel.app/docs/api) · [Supabase RPC reference](https://taskro-admin.vercel.app/docs/rpc) · [Documentation index](docs/README.md)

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

## Implementation boundaries

This repository contains implemented workflows, historical design notes, demo screens, and provider integrations with different readiness levels. The current handbook and latest migrations take precedence over older aspirational documents. A model, table, route, or successful build does not establish that an external provider or native release is operational.

In particular, automated payouts/refunds, reliable closed-app push, universal direct-call connectivity, and native Firebase social/phone parity must not be inferred from the schema or web behavior. Real receiving details, deployment secrets, provider restrictions, migration parity, and device acceptance remain environment responsibilities. See the [release checklist](docs/handbook/releases-testing.md).

Do not commit passwords, service-role keys, environment files, private account reports, customer exports, or mobile signing material. No project-wide open-source license is declared; public repository visibility alone does not grant an additional license to the application or assets.

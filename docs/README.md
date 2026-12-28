<p align="center"><img src="../apps/mobile/assets/brand/taskro-logo.png" alt="Taskro — You task, we take care" width="300"></p>

# Taskro documentation index

Start with the current implementation handbook. It distinguishes customer, worker, and administrative workflows and explicitly identifies provider/platform limitations.

## Product handbook

- [Get Help customer journey](handbook/customer.md)
- [TaskHero work journey](handbook/taskhero.md)
- [Admin and Super Admin operations](handbook/admin.md)
- [Application and Supabase architecture](handbook/architecture.md)
- [Authentication and completion codes](handbook/authentication.md)
- [Manual UPI and cash payments](handbook/payments.md)
- [Maps, tracking, chat, and calls](handbook/maps-and-communication.md)
- [Release acceptance checklist](handbook/releases-testing.md)

## Developer guides

- [Local setup](development/setup.md)
- [Environment and provider configuration](development/environment.md)
- [Repository structure and ownership boundaries](development/repository-map.md)
- [Database changes and fixtures](development/database.md)
- [Testing strategy](development/testing.md)
- [Feature module catalog](modules/README.md)

## Design and operations

- [Focused investigation playbooks](playbooks/README.md)

- [System overview](design/system-overview.md)
- [Booking sequence](design/booking-sequence.md)
- [Authorization model](design/authorization.md)
- [Data lifecycle and media](design/data-lifecycle.md)
- [Deployment runbook](operations/deployment.md)
- [Incident triage](operations/incident-triage.md)
- [Email and notification operations](operations/notifications.md)
- [Release acceptance matrix](operations/acceptance-matrix.md)

## API contracts

- [120 source-observed operational API catalog](api/operations/README.md)
- [81 database, Auth and Storage reference sheets](api/resources/README.md)
- [Machine-readable operational catalog](api/operations/catalog.json)

- [Detailed API integration handbook](api/README.md)
- [Per-endpoint RPC guides and examples](api/rpc/README.md)
- [HTTP endpoint guides](api/http/places.md)

- [HTTP route inventory](reference/http.md)
- [Supabase RPC inventory](reference/supabase-rpc.md)
- [Reference maintenance and generation](reference/README.md)

The published portal is at [Taskro Docs](https://taskro-admin.vercel.app/docs), with separate [HTTP](https://taskro-admin.vercel.app/docs/api) and [RPC](https://taskro-admin.vercel.app/docs/rpc) Scalar references. Public docs contain contracts, not account credentials or customer records.

## Historical planning material

Earlier files such as `architecture.md`, `api-contracts.md`, `roles-permissions.md`, `security-compliance.md`, and `screen-inventory.md` preserve previous requirements and proposed designs. Some describe superseded product geography, APIs, roles, or unimplemented infrastructure. Treat them as historical context; resolve current behavior against the handbook, source, and latest migrations. They are not release certifications.

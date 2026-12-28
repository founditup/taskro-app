# Security policy

## Reporting a vulnerability

Do not post exploitable details, credentials, customer data, or private evidence in a public issue. If GitHub private vulnerability reporting is enabled for this repository, use its Security tab. Otherwise contact the repository owner privately through an established channel and request a secure reporting destination before transmitting sensitive details. This file does not imply that private reporting or a response SLA is already configured.

Include affected commit/version, component, prerequisites, a minimal reproduction using disposable accounts, expected versus actual access, and likely impact. Avoid sending live database dumps or real customer files.

## Application boundaries

Customers, TaskHeroes, and admin memberships have distinct access. RLS, database grants, workflow RPCs, and Storage policies enforce authorization; UI visibility alone is insufficient. Public client keys are expected in bundles, while service-role/provider secrets must remain server-side. Firebase identity exchange must not confer administrative membership.

Completion codes, media URLs, identity evidence, exact locations, and payment receipt material require careful handling. Never disable RLS, expand anonymous access, or bypass payment/completion prerequisites as a temporary production repair without a reviewed security change.

## Dependency and release review

Inspect production and development dependency findings separately. A clean package audit does not establish application security, and a passing build does not establish migration/provider parity. Validate affected authorization paths and restore/recovery procedures for releases. No supported-version matrix or remediation SLA is promised by this document.

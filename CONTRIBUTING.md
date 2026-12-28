# Contributing to Taskro

Read the [documentation index](docs/README.md) and identify the owning workspace before changing code. The customer and TaskHero applications share implementation modules, while administrative operations have additional membership and database requirements.

## Development process

1. Create a focused branch and reproduce the problem in an isolated environment.
2. Describe the affected audience, current behavior, and intended result. Reference source paths and current RPC signatures rather than old planning documents.
3. Implement the smallest complete change across UI, data access, authorization, migrations, and documentation as needed.
4. Run relevant type checks, targeted tests, and builds. Shared features may require both Expo audiences. SQL/concurrency fixtures require the intended database environment and session ordering.
5. Open a pull request with the concrete before/after behavior, checks actually run, and remaining limitations. Do not mark unperformed provider/native tests as passed.

## Data and security

Use placeholders and isolated test accounts. Never commit local environment files, secrets, login reports, exact customer locations, private media, or signing keys. Do not solve authorization failures by broadly weakening grants or RLS. New privileged commands need unauthorized-actor tests and state/concurrency checks.

## Contracts and documentation

Update HTTP contracts when changing explicit Next.js handlers. Regenerate the RPC reference after migrations or client RPC call changes. Keep handbook Markdown identical to the registry used by the live portal. Run `npm run docs:check` and follow [reference maintenance](docs/reference/README.md).

Dependency changes must include the lockfile and affected builds. Avoid unrelated formatting or dependency churn. Generated assets, binary releases, vendor deployment copies, and private operational evidence should remain outside the source commit.

The repository does not currently declare a project-wide open-source license or a formal external contribution agreement. Confirm permission with the maintainers before reusing third-party or customer-owned assets.

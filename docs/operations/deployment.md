# Deployment runbook

Taskro has three deployment audiences: customer web export, TaskHero web export, and the Next.js admin/server application. Native application artifacts are separate releases. Sharing source does not make these interchangeable deploy targets.

## Prepare

Record the source commit, destination project, environment configuration version, migration state, and checks performed. Install from the root lockfile. Verify provider allowlists, Supabase Auth redirects, application audience, hosted map URLs, and server-only secret placement. Do not infer a live provider configuration from a checked-in template.

## Build and publish

Build admin with `npm run build -w taskro-admin`. Its prebuild copies the pinned Scalar distribution and license into public assets. Export each Expo workspace separately with its `build:web` script. Configure SPA/deep-link handling for the hosting target and keep each app's environment isolated.

If staging outside the monorepo, preserve workspace dependencies intentionally: a copied app manifest that references `@taskro/maps` cannot resolve an unpublished workspace package without bundling or a local vendor mapping. Never upload private `.env.local` files to solve that problem.

## Verify and recover

Verify public entry routes, role-aware sign-in, recovery redirects, map search, task submission/admin visibility/worker release, and docs downloads. Record the deployment URL and source commit. When rolling back application code, inspect database compatibility first; migrations and provider state do not automatically roll back with a Vercel deployment. Use [acceptance scenarios](acceptance-matrix.md) for cross-workspace evidence.

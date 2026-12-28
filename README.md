# Taskro

Production-oriented monorepo for the Taskro customer marketplace, TaskHero earning experience, and Taskro operations admin.

## Apps

- `apps/admin`: Next.js operations console
- `apps/mobile`: Get Help customer Expo Router app
- `apps/taskhero`: separate TaskHero Expo Router app, sharing feature modules
- `packages`: shared domain models and maps
- `supabase`: PostgreSQL migrations, RLS policies, seed data, and database tests

## Local setup

1. Use Node.js 22.13 or newer. Copy each app's `.env.example` to its own `.env.local` and configure the required providers. Environment files and signing credentials are excluded from Git.
2. Run `npm install`.
3. Run `npm run dev:admin`, `npm run dev:mobile`, or `npm run dev:taskhero`.

Production flows require a configured Supabase project and the applicable migrations. Explicit demo routes use sample data and do not replace live acceptance testing. Production secrets must remain server-side.

## Documentation and checks

- [Live product guides](https://taskro-admin.vercel.app/docs)
- [Scalar HTTP reference](https://taskro-admin.vercel.app/docs/api)
- [Scalar Supabase RPC reference](https://taskro-admin.vercel.app/docs/rpc)
- [Documentation maintenance](docs/reference/README.md)
- [Release and testing checklist](docs/handbook/releases-testing.md)

Run `npm run typecheck` and `npm test` for workspace checks. Build the admin with `npm run build -w taskro-admin`; its prebuild prepares the pinned Scalar assets. Export each Expo app with `npm run build:web -w @taskro/mobile` or `npm run build:web -w @taskro/taskhero`.

Local deployment copies, private reports, generated builds, environment files, and Android/iOS signing keys are intentionally not included. Configure deployment environment variables separately; do not publish account passwords or service-role keys.

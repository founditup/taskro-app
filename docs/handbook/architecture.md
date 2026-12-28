# Application and Supabase architecture

## Applications and shared code

- `apps/mobile` is the Get Help Expo Router application, with customer routes and shared customer/TaskHero feature implementations.
- `apps/taskhero` is a separate TaskHero Expo Router application with its own app configuration, audience, routes, builds, and native identifiers. Many route files re-export shared implementations; verify both apps when shared code changes.
- `apps/admin` is the Next.js admin portal and hosts selected server routes.
- `packages/domain` contains reusable schemas, types, permissions, and a state model. `packages/maps` contains shared map components and coordinate/link utilities.

The domain state model is not a substitute for the deployed SQL: the current database uses states such as `assigned` and `awaiting_confirmation`, and later migrations replace earlier functions and policies.

## Direct Supabase workflows

Clients use Supabase Auth sessions and a public/publishable project key. Services call `.from(table).select(...)` for catalog, owned tasks, profiles, pricing history, conversations, and payment records. Permitted table CRUD handles data such as addresses, availability/profile preferences, connection requests, messages, and task-linked foreground location pings. Ownership filters improve query scope; RLS and database grants enforce access.

Sensitive multi-step commands use `.rpc(...)`: task submission, pricing response, approval, claiming, transitions, manual-payment recording, completion-code operations, and work-note saves. Task transitions carry an expected version; several functions lock the task and append `task_events` transactionally. Clients must handle conflicts and reload rather than overwrite newer state.

Storage uploads and metadata writes are distinct operations. Task/proof/chat/KYC files use bucket-specific paths and policies. Private media readers request short-lived signed URLs and must recover from expired or denied links. The company QR and Finance receipt buckets have different readers and purposes.

Realtime subscriptions deliver table changes/signaling; polling and explicit reload also exist. A notification or subscription event is not proof that a state transition succeeded: read the authorized record after reconnecting or an ambiguous response.

## Server and documentation boundaries

Next.js routes include `/api/firebase/session` for Firebase-to-Supabase identity exchange, `/api/places` for server-key Google lookup, and `/api/internal/task-emails` for protected email-outbox processing. A SQL email outbox exists; this does not establish a general queue/worker platform for all business operations. There is no implemented universal custom REST task API to assume here.

The portal entry is `/docs`; guides live at `/docs/[slug]`. `/docs/api` presents Scalar HTTP documentation and `/docs/rpc` presents Scalar RPC documentation. Follow those contracts alongside source and migrations. The guide registry embeds Markdown strings without runtime filesystem access; render with ReactMarkdown GFM and raw HTML disabled.

## Source reference

See app route trees, `apps/mobile/src/lib/supabase.ts`, feature service modules, `apps/admin/app/api`, and `supabase/migrations`. Source presence is not evidence that migrations, external providers, or native releases are live.

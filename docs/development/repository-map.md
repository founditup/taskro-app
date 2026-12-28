# Repository map

| Directory | Responsibility | Change implications |
| --- | --- | --- |
| `apps/mobile/app` | Customer routes and shared route-level entry points | Preserve customer navigation and audience restrictions |
| `apps/mobile/src/features` | Booking, worker, chat, calls, maps, identity, notifications, analytics | Changes may affect both Expo apps |
| `apps/mobile/src/data` | Shared application data operations, including completion codes | Match current RPC signatures |
| `apps/taskhero/app` | Separate worker route tree | Many screens reuse shared implementation |
| `apps/admin/app` | Next.js pages, HTTP handlers, and docs routes | Separate server-only logic from client code |
| `apps/admin/components` | Operational UI, payment instructions, pricing, CMS | Preserve membership-specific actions |
| `apps/admin/lib` | Admin data access, identity exchange helpers, contracts | Keep secrets and privileged operations server-side |
| `packages/domain/src` | Shared contracts, schemas, permissions, lifecycle model | Database rules remain authoritative |
| `packages/maps/src` | Shared map/link/coordinate presentation helpers | Legacy names need not indicate active provider |
| `supabase/migrations` | Ordered schema, policy, grant, function changes | Later migrations can replace earlier behavior |
| `supabase/tests` | SQL integration and concurrency fixtures | Inspect setup and cleanup before running |
| `scripts` | Maintenance, source inventory, and operational helpers | Some perform live mutations; do not run blindly |

`work`, `outputs`, environment files, dependency trees, generated builds, and signing material are intentionally outside the committed source. Historical scripts can depend on private local fixtures that are not distributed.

Route wrappers are not separate backend services. Locate the shared implementation before duplicating behavior into the TaskHero tree. Similarly, a TypeScript lifecycle enum is not proof that every status is accepted by the current database function.

# System overview

Taskro is a monorepo with three user-facing workspaces and shared backend state. Customer and worker clients use Supabase sessions for permitted data operations; the admin uses additional membership authorization. Selected integrations run through Next.js HTTP handlers, not a universal custom REST backend.

```mermaid
flowchart TB
 subgraph Clients
  C[Get Help]
  H[TaskHero]
  A[Admin console]
 end
 C --> DB[PostgreSQL: RLS + grants + transactional RPCs]
 H --> DB
 A --> DB
 C --> ST[Supabase private Storage]
 H --> ST
 A --> ST
 DB --> RT[Realtime / persisted notifications]
 RT --> C
 RT --> H
 C --> API[Next.js integration routes]
 H --> API
 API --> P[Places / Geocoding / identity providers]
 API --> O[Email outbox worker]
```

Do not equate frontend ownership filters with authorization. The database must reject inappropriate reads and writes even when called without the UI. Sensitive workflow commands use RPCs to combine preconditions, locks/version checks, mutations, and events.

Media upload and application metadata creation are separate operations. Realtime accelerates updates but does not replace a durable read. Documentation is served by the admin app through curated static contracts and Markdown guides; it does not expose live records.

Read [authorization](authorization.md) and [data lifecycle](data-lifecycle.md) before adding an integration that crosses workspace or storage boundaries.

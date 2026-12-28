# Taskro Supabase backend

PostgreSQL/Supabase backend for the customer marketplace, TaskHero app, and privileged admin operations. The deployed Taskro apps target project `wswztjhjtromzitusjmd`; consult `docs/production-status.md` for verified launch status and remaining blockers. Never place private keys in this repository.

## What is modeled

- Auth-linked customer/hero/admin profiles, granular admin memberships, KYC state, skills, availability, addresses, and B2B memberships.
- Tasks with scheduled/recurring architecture, multiple stops, checklist, instant/quote booking, assignment offers, immutable events, and an explicit actor-aware state graph.
- Configurable pricing, tax/commission breakdowns, coupons, payment authorization/capture/refund records, purchase expenses, wallets, immutable ledger entries, and payouts. All amounts are integer paise.
- Per-task chat, attachments, proof of work, bilateral ratings, disputes, support, notifications, live hero locations, SOS incidents, and risk flags.
- Private Storage buckets for task files, proof and KYC; public avatars; MIME/size restrictions and owner/participant RLS.
- RLS on every public table, no anonymous marketplace grants, least-privilege authenticated grants, security-invoker view, protected helper functions, and service-only financial/admin mutations.

## Local setup

Install the Supabase CLI, then from the repository root:

```sh
supabase start
supabase db reset
supabase test db
supabase db lint --level warning
```

The CLI applies all migrations, including the baseline live catalog. `seed.sql` is intentionally empty so local resets never create demo pricing, coupons, bookings, or accounts. Create disposable Auth users in an isolated local environment for integration tests; `auth.users` remains Auth-owned.

## Security and integration contract

- Browser/mobile clients use only a publishable key. Never expose `service_role` or database credentials.
- Payment webhooks, wallet postings, refunds, payouts, KYC decisions, risk flags, pricing administration, matching, system transitions, and admin overrides belong in trusted Edge Functions/server code using validated provider signatures and idempotency keys.
- Direct task `UPDATE` is intentionally not granted. Call `transition_task_status(task_id, to_status, expected_version, payload)` for customer/hero transitions. System-only transitions should be performed by trusted backend code and recorded in `task_events`.
- File paths are `<uploader-user-id>/<task-id>/<random-filename>` for `task-attachments` and `proofs`; `<user-id>/<random-filename>` for `avatars` and `kyc`. Use random object names and never place secrets in metadata.
- Wallet balances are derived from the immutable ledger. Post balanced, idempotent entries in a serializable server-side transaction; do not store a writable balance column.
- `profiles.role` and status are protected from self-escalation by RLS. Admin memberships and authorization metadata must only be written by trusted backend/admin flows, never `user_metadata`.
- Coordinates are intentionally plain numeric columns for portability. At scale, add PostGIS geography and GiST indexes in a follow-up migration after defining exact radius/retention queries.
- Apply data retention for exact locations, chat media, KYC documents, provider payloads, and proofs. The schema does not guess legal retention periods.

## State machine notes

The transition graph lives in `private.task_status_transitions`; state changes use optimistic locking via `tasks.version`. The public function authorizes only customer, assigned hero, or admin actors. Automated payment, matching, timeout, refund, and release transitions should be implemented as trusted server workflows with transactional event writes.

One implementation detail to preserve: the initial function records state changes, but production server workflows should also assert domain prerequisites (for example, authorized payment before `requested`, required proofs before `proof_submitted`, and balanced ledger postings before `payment_released`) in the same transaction.

## Recommended pre-production work

1. Add provider-specific webhook inbox/outbox processing with signature verification and replay tests.
2. Add pgTAP role fixtures for customer A/customer B/hero/admin and test every policy allow/deny path.
3. Implement privileged RPCs for draft submission, quote acceptance, assignment, payments, wallet posting, refunds, disputes, and payouts.
4. Add retention jobs, audit export, observability, rate limiting, and abuse thresholds.
5. Run `supabase db lint`, database advisors, load tests, backup/restore drills, and a legal review for payments, KYC, tax, safety, and medicine-related tasks.

# Architecture

## Boundaries

Customer app, TaskHero app, and admin panel are clients of one versioned API. The API owns authentication/authorization and orchestrates independently testable modules: task, matching, pricing, payment, location, chat, proof, reputation, wallet/payout, support/dispute, notification, risk, and analytics. PostgreSQL is the transactional source of truth; object storage holds encrypted proof/KYC media; a queue/outbox drives notifications, matching, analytics, and reconciliation. Realtime updates are projections, never the authoritative state.

`@taskro/domain` contains wire-safe enums, validation schemas, transition policy, permissions, and ports. It must not import UI, database, payment-provider, or cloud SDK code. Infrastructure adapters implement the ports.

## Core flow

1. API validates a command and idempotency key.
2. Transaction locks/checks task version, authorizes policy, appends a task event, updates the task snapshot, and writes an outbox record.
3. Workers consume outbox events with deduplication. Providers are called through adapters.
4. Clients receive sanitized realtime updates and can recover by fetching the task timeline.

Use a transactional outbox; at-least-once consumers; per-provider idempotency; optimistic concurrency; short-lived signed media URLs; dead-letter queues; and reconciliation jobs for payments/payouts. Location is high-volume, short-retention telemetry separated from the immutable business-event ledger. Offline Hero commands queue locally with a client operation ID and observed task version; conflicts must be surfaced, not silently overwritten.

## Ownership and rollout

Feature flags and server-side configuration gate bidding, recurring tasks, loyalty, subscriptions, AI assistance, B2B, and languages. Pricing/category/proof requirements are effective-dated configuration with audit history. AI may suggest category, price, or support responses but cannot autonomously approve KYC, release money, resolve safety disputes, or perform destructive admin actions.

Requirements: REF-1–2, REF-11–21, REF-35, REF-51–69, REF-70–84, REF-88–89.

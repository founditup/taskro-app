# Domain model and lifecycle

Canonical definitions live in `packages/domain/src`. Task IDs use `TK-YYYY-<opaque sequence>`; database identifiers should remain non-guessable. Monetary values are integer minor units with explicit currency. Purchase budget, customer service charge, platform revenue, taxes, Hero earnings, tips, credits, authorization, capture, release, refund, and payout are separate ledger concepts.

## Lifecycle policy

The exported transition graph models the reference’s primary and exception states. A transition command includes expected status, expected version, reason, actor, and idempotency key. Each accepted command atomically updates the current snapshot and appends an immutable event. Terminal states reject ordinary mutation. Disputes and refunds are explicit flows rather than booleans.

Important invariants:

- only one active assignment per task and one active task per Hero unless policy explicitly allows more;
- assignment acceptance is compare-and-set; expired offers cannot win;
- `COMPLETED` requires configured proof and customer/admin/system confirmation;
- money release requires completed state and successful capture/reconciliation;
- shopping capture cannot exceed authorization; unused purchase authorization is voided/refunded;
- cancellation computes an itemized quote before confirmation;
- admin overrides require reason, permission, step-up authentication for sensitive actions, and audit event;
- events are append-only and contain no secrets or raw payment credentials.

The status graph intentionally permits dispute/refund recovery paths. Product and finance must approve effective cancellation, auto-completion, dispute, and refund policies before launch.

Requirements: REF-14, REF-17–21, REF-41–45, REF-54, REF-61, REF-80–81, REF-88.

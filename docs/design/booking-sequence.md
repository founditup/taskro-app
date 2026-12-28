# Booking and approval sequence

```mermaid
sequenceDiagram
 participant C as Customer
 participant D as Database RPCs
 participant A as Operations / Finance
 participant H as TaskHero
 C->>D: Submit request with ordered stops and requirements
 D-->>A: Submitted task visible to authorized operations
 A->>D: Offer price or ask a question
 D-->>C: Current pricing conversation
 C->>D: Accept current offer
 A->>D: Approve reviewed task
 alt Manual UPI
 D-->>C: Payment pending and published receiving instructions
 C->>C: Pay outside the application
 A->>D: Independently confirm exact receipt
 else Cash
 D->>D: Apply cash release prerequisites
 end
 D-->>H: Dispatchable work / in-app notification
 H->>D: Claim with current eligibility and version checks
 D-->>C: Assigned TaskHero
 H->>D: Progress, checklist and proof
 C->>D: Generate completion code after reviewing work
 H->>D: Verify customer completion code
 D-->>C: Completed task
```

This sequence summarizes the reviewed/manual-pricing journey; it is not a complete status enum. Customer acceptance and operational approval are separate. UPI settlement confirmation must not be inferred from an uploaded image or an accepted offer.

When an operation times out, reload the task before retrying. A notification does not prove assignment, and receiving an availability alert does not reserve work. Two workers can inspect the same request; only the successful database claim establishes assignment. See [booking](../modules/booking.md) and [payments](../modules/payments.md) for implementation pointers.

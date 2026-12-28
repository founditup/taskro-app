# Admin and Super Admin operations

## Access and roles

Admin sign-in requires an active profile and a row in `admin_memberships`. A customer/TaskHero persona or signup metadata does not grant admin rights. `requireAdmin()` checks the authenticated user, membership, and profile; database RLS, grants, triggers, and RPCs enforce authorization. Super Admin satisfies the shared SQL role helper's role checks, but still follows workflow prerequisites, including completion-code verification.

These are implemented capabilities, not a promise that every permission in the domain package has an admin screen:

| Action | Allowed memberships, including Super Admin |
| --- | --- |
| Offer task prices and ask pricing questions | Operations, Finance, Super Admin |
| Approve submitted tasks for release | Operations, Super Admin |
| Publish company receiving instructions/QR | Operations, Finance, Super Admin |
| Record a received manual UPI payment | Finance, Super Admin |
| Review optional TaskHero KYC evidence | KYC, Operations, Super Admin |
| Review service providers; edit categories | Operations, Super Admin |
| Change support-ticket status | Support, Operations, Super Admin |

Support can monitor the offline-payment workspace but cannot record received money. Analytics membership is not an implied mutation permission. Use actual RPC/RLS checks rather than the older aspirational role matrix when resolving access questions.

## Review a task

Open the task queue and inspect the complete brief, stops, attachments, price history, and work notes. Pricing and approval are distinct. For manual UPI, offer a positive price, wait for customer acceptance, then approve. Approval changes the task to `payment_pending`; Finance confirmation releases it to `requested`. Cash approval can release directly to `requested` without the same UPI acceptance prerequisite.

A stale version means another action changed the record. Reload and review the new state before resubmitting. Do not bypass the RPC with direct task updates. Optional KYC approval requires actual uploaded private evidence; it is not automatic identity verification.

## Receiving instructions and settlement

Finance or Operations can upload a PNG, JPEG, or WebP receiving QR of at most 5 MB and save active instructions. Selecting or uploading an image alone does not publish it. An actual company-approved destination must still be supplied, saved, and verified from the customer payment screen in the intended environment.

Finance must independently verify receipt, upload its private receipt evidence, provide a transfer reference and settlement note, and record the exact task amount. The `captured` database status represents admin-confirmed manual settlement, not automatic gateway capture. Refunds, payouts, and cash reconciliation require separate evidence and operational validation.

## Source reference

See `apps/admin/lib/supabase.ts`, `lib/task-pricing.ts`, `components/admin-dashboard.tsx`, `components/offline-payments.tsx`, and the latest corresponding Supabase migrations. This handbook does not provision accounts or certify a deployment.

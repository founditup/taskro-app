# Live Taskro admin

Run from apps/admin:

- `npm run dev`
- `npm run build` (or `npm run build -- --webpack` where Turbopack worker ports are restricted)
- `npm test`

Configuration uses NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY from .env.local. The console uses the signed-in user's session; no service role credential is needed or used.

Email/password sign-in matches the current mobile authentication. There is no console signup. An active profiles row and at least one active admin_memberships row are required. Membership is read again before every data load and mutation. Browser checks control presentation; the database's grants, RLS policies and RPC checks enforce access to data and mutations.

Overview counts are exact counts of records visible to that session, across all time. Section tables use 25-row pages; search filters the current page. No chart values or financial totals are invented. An empty RLS response is presented as no visible records, not proof of an empty marketplace.

Supported writes:

- Category creation and editing (name, description, slug, active state, KYC requirement and sort order) for operations/super_admin memberships through `admin_save_category`. Existing category descriptions are loaded before editing. The database RPC authorizes and validates the write.
- Optional TaskHero KYC review for kyc/operations/super_admin memberships through `admin_review_hero`. TaskHeroes can go online and accept work without Aadhaar/PAN. Evidence is loaded from private KYC storage using short-lived signed links; the verified badge requires a submitted document and human review.
- Provider review status, review notes, reviewer, review timestamp and publication timestamp for operations/super_admin memberships through `admin_review_provider`. The database RPC authorizes the update and confirms a returned row.
- Support ticket status changes for support/operations/super_admin memberships through `admin_set_ticket_status`.
- Existing admin task transitions through transition_task_status, passing the loaded task version and an audit note. Unsupported states remain read-only. Assignment is unavailable because the transition RPC does not assign a hero. Payment and refund processing remain read-only.

Profile moderation, payment/refund/payout execution and cash reconciliation remain read-only. A pricing-rule RPC exists in the schema, but the console does not offer editing because no live pricing engine consumes those rules for customer bookings yet. Data may be limited by membership-specific RLS. No mobile files or migrations are changed by this implementation.

A temporary super-admin account was provisioned for the 11 October acceptance pass. Sign-in and live RLS-visible overview/task/customer/hero data were browser-verified. Role-specific visibility, membership revocation, category/provider mutation, real KYC review, support changes, and task-version conflicts still require separate acceptance testing. Automated auth tests do not substitute for those checks.

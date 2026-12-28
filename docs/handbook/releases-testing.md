# Release and testing checklist

## Establish the target

Use this handbook as a description of checked-in behavior, not proof of a live deployment. Later migrations replace earlier policies/functions; historical production notes can describe superseded cash-only, KYC, map, or authentication behavior. Confirm the target's migration history, configuration, and artifacts before approving a release. Node must satisfy each workspace's engine requirement; the Expo apps currently require Node 22.13 or newer.

Get Help and TaskHero are separate Expo applications. Check both audience/role entry paths, exports, native identifiers, and shared feature behavior. Check the Next.js admin separately. A successful web export does not validate native permissions, recovery links, WebView maps, or calls.

## Local checks

From the repository root, the available commands include:

```sh
npm run typecheck
npm run lint
npm test
npm run build:web --workspace @taskro/mobile
npm run build:web --workspace @taskro/taskhero
npm run build --prefix apps/admin
```

Root commands use workspace scripts with `--if-present`; a workspace without a script is skipped, not verified. Admin has no typecheck script: use `npx tsc --noEmit --incremental false --project apps/admin/tsconfig.json` for an explicit check. The mobile test script does not discover every colocated feature test, including some customer/Firebase/completion tests; run relevant files explicitly with `node --test <path>` when changing them.

Database checks require an isolated disposable Supabase environment. `supabase db reset` destroys local database data: use it only for disposable fixtures, never against a linked/shared environment. Run schema and feature SQL checks from `supabase/tests`, including approval/manual-UPI, QR security, completion OTP, identity links, and work notes as applicable. Inspect each script first; concurrency setup/winner/contender/verify files need coordinated sessions and do not prove races when run sequentially. Test rollback scripts only in the disposable environment.

## Acceptance scenarios

- Customer: submit a real-coordinate request, review/reject/accept current pricing, verify approval remains separate, and inspect task progress/proof.
- Operations/Finance: test role-denied actions, approve UPI only after acceptance, publish test receiving settings, verify exact manual settlement and duplicate rejection, then confirm dispatch eligibility. Keep test transfers and fixtures out of real customer work.
- TaskHero: exercise online/GPS claim checks, a competing claim, proof/checklist requirements, customer code success/expiry/lockout, and stale-version recovery.
- Privacy and communication: test unrelated-account denials, private media expiry, connection acceptance/blocking, Realtime reconnection, foreground location stopping, and calling on restrictive networks.

Verify provider setup, recovery email delivery, real receiving-QR publication, scheduled email-outbox invocation, monitoring, backups/restore, dependencies, and real-device builds before claiming production readiness. Table/schema support alone does not certify automated payouts, refunds, background push, or universal call connectivity.

## Portal review and release evidence

Check `/docs`, every `/docs/[slug]`, `/docs/api` (Scalar HTTP), and `/docs/rpc` (Scalar RPC). Guides must render as Markdown with GFM and no raw HTML. Keep each handbook file byte-for-byte equal to its inline registry body; registry import must not read the filesystem.

Record commands actually run, failures/skips, migration/config versions, and acceptance evidence without private credentials or completion codes. Separate local verification from deployed acceptance. Preparing these guides performs no deployment, database migration, receiving-settings publication, or account provisioning.

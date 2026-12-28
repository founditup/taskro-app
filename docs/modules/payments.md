# Payment module

Current customer settlement supports cash and manual UPI. It is not an automated gateway implementation. Publishing company receiving instructions, customer payment, finance evidence, release to workers, and worker payout are distinct actions.

Admin UI lives in `apps/admin/components/offline-payments.tsx`; receiving-image handling is supported by `apps/admin/lib/offline-payment-qr.ts`. The customer payment presentation and calculation helpers live under `apps/mobile/src/features/customer`. Consult the latest approval/manual-UPI migration for dispatch prerequisites.

For UPI, operations offers a positive price, the customer accepts it, and approval leaves the request payment pending. Authorized Finance/Super Admin independently verifies exact receipt and records evidence before dispatch release. Customer screenshots or UPI application launch do not prove settlement. Receiving QR upload/save/publication and finance receipt evidence have different permission scopes.

Keep amounts and units explicit; database financial amounts use paise while UI can display rupees. Never double-convert when generating a UPI intent or formatting totals. Test duplicate confirmations, wrong amounts, stale task versions, unpublished receiving settings, and unauthorized finance actions. Completing work or showing a wallet entry does not automatically transfer funds to a worker.

# Manual UPI and cash payments

## Manual UPI lifecycle

The client stores manual UPI as `payment_method='online'`. This label does not mean an integrated automatic payment gateway.

1. Customer submits the task for manual pricing. Admin offers a price; the customer accepts the current offer.
2. Operations or Super Admin approves the task. The accepted-price request moves from `draft` to `payment_pending`.
3. The customer opens Get Help Payments and pays the approved amount through the published company destination.
4. Finance or Super Admin verifies receipt outside Taskro and records the payment with evidence.
5. The transaction creates a `manual_upi` charge marked `captured`, records the verified claim, and moves the task to `requested` for dispatch.

Dispatch checks approval and, for the manual online flow, the exact accepted amount, currency, payer, captured amount, and absence of a refund. Opening the payment app, sending money, or uploading an image never automatically satisfies those checks.

## Publish company receiving details

Finance, Operations, or Super Admin manages `offline_payment_settings`. Supply actual approved receiving instructions and a destination: company QR, valid UPI details, or an HTTPS payment link. QR images support PNG/JPEG/WebP up to 5 MB, stored privately under immutable `company/` paths. Uploaded QR takes display priority over a generated VPA QR.

Save with active publication enabled, then verify the saved version and customer view. Merely receiving a QR file, selecting it, or adding local code does not publish it. This handbook does not supply, approve, or publish a real company destination. Settings conflicts require reloading before another save. Customer QR access uses a short-lived signed URL; refresh if it expires.

For VPA-generated UPI links, the amount and task reference come from the owned `payment_pending` task. An uploaded static QR may require manually entering the amount in the payment app; check recipient and agreed amount before paying.

## Record a verified transfer

Finance records the exact task amount in integer paise, a unique transfer reference, a settlement note, and its uploaded private receipt. Receipt images support PNG/JPEG/WebP up to 8 MB in `offline-payment-proofs`; they are not customer-visible receiving QR images. Database checks reject duplicate references/captured charges and mismatched amounts. After an uncertain response, reload payments and task status before retrying.

## Cash and remaining boundaries

Cash approval can release a task directly to `requested`, with expected cash reconciliation and payment due after work. Cash is not automatically reconciled. Task completion OTP confirms work only. Neither completion nor a manually captured charge proves a TaskHero bank payout, automated refund, escrow, or a functioning payout processor. Validate those operations separately before promising settlement behavior.

## Source reference

See `apps/admin/components/offline-payments.tsx`, `apps/mobile/src/features/customer/payment.ts`, and migrations `20261011135409_admin_manual_payment_receipts.sql`, `20261225190631_company_upi_qr_upload.sql`, and `20261225194856_approval_manual_upi.sql`.

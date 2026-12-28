# Get Help customer guide

## Create and submit a request

Use the Get Help app with an active customer account. Choose a service, describe the work, select real address suggestions or map pins, and check stop order, schedule, contacts, requirements, and attachments before submitting. Keep the task number for support. A saved draft or submitted request is not an assigned booking.

New requests require Operations approval. For manual pricing, read the admin offer and conversation; accept, reject, ask a question, or answer an admin question. Acceptance saves the agreed price but can leave the task in `draft` until approval. Refresh before responding if the offer changed.

## Pay and follow the task

For manual UPI, the sequence is admin price offer → customer acceptance → Operations approval → `payment_pending` → Finance confirms received funds → `requested` and dispatch. Open Payments for the approved task's company receiving details. Opening a UPI app, scanning a QR, or sending money does not confirm payment in Taskro. Keep the transfer reference and contact support if confirmation is delayed; avoid paying twice.

Cash requests become available after approval, with cash due after completion. Cash collection and reconciliation are separate from online payment records. Neither method guarantees assignment or a TaskHero payout.

Open Tasks and tracking to see the assigned TaskHero, task messages, proof, progress, and saved work notes where available. Location appears only when the TaskHero shares it in the foreground; it is not continuous background tracking.

## Confirm work and get help

After proof submission, the task enters `awaiting_confirmation`. Review the work, required checklist, and uploaded proof. Generate the six-digit completion code and share it only with your assigned TaskHero when satisfied. The TaskHero enters it to complete the task. This in-app Supabase code is neither a login OTP nor payment confirmation. Expired or locked codes require the displayed retry/support flow.

Use the cancellation control only when available and review its confirmation. Cancellation does not itself prove a refund. Use Support for incomplete work, payment discrepancies, or unavailable actions.

Direct connections require the TaskHero to accept your request before chat or calls. Calling depends on permissions and network conditions; no background incoming-call delivery is guaranteed.

## Source reference

Current workflows: `apps/mobile/src/app/(customer)`, `features/customer/ManualPriceCard.tsx`, `features/customer/payment.ts`, and `data/completion.ts` under `apps/mobile/src`.

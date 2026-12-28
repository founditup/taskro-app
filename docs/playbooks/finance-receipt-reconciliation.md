# Reconcile manual UPI receipt and task release

## Evidence boundaries

Company receiving instructions, a customer transfer, a payer reference, a private receipt image, a recorded payment and worker dispatch are separate facts. Taskro's current manual UPI flow is not an automatic gateway capture service.

Use approved private operational channels for financial evidence. Do not ask for a screenshot in a public repository and do not share a receiving destination that has not been company-approved.

## Reconcile before recording

1. Identify the task, agreed amount in paise, customer acceptance and admin approval state.
2. Confirm the currently published receiving instructions and QR/link correspond to the approved company destination.
3. Independently inspect actual transfer evidence through the authorized finance process. An image upload or UPI app launch is insufficient.
4. Match amount, payer reference and intended task. Investigate reused references and partial/wrong transfers before any state change.
5. Confirm the operator has the Finance/Super Admin permission required to record receipt; publishing instructions is a different capability.
6. Record the exact amount, authorized proof object path and settlement note using the intended command. Read back the resulting state.

## Ambiguous or duplicate attempts

A client timeout can occur after a successful mutation. Reload the task and payment history before retrying. Do not create an offset entry or a second capture to make the UI appear consistent. Wrong amounts, stale records and duplicate confirmations require explicit investigation.

Verify that release occurs only when the current prerequisites are satisfied. A completed task or visible wallet entry is not proof of a bank payout. Cash reconciliation, refunds and payouts require separate operational evidence.

Related: [manual payments](../handbook/payments.md), [receipt command](../api/rpc/admin_record_offline_payment.md), [payment module](../modules/payments.md).

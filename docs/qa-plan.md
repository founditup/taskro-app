# QA plan

## Test strategy

| Layer | Coverage |
|---|---|
| Domain unit/property | every allowed/forbidden transition and actor; terminal states; money conservation/rounding; price/cancellation boundaries; permissions; schemas; time zones |
| Service/contract | idempotent retries, optimistic conflicts, outbox atomicity, duplicate/out-of-order webhooks/events, provider timeouts, signed uploads, authorization on every resource |
| Integration | database constraints/transactions, queue replay/DLQ, payment and payout sandboxes, KYC, maps, push/SMS/email, storage scan/delete, realtime reconnect |
| End-to-end | all launch screens and primary customer/Hero/admin journeys, deep links, localization, accessibility, support/safety, finance reconciliation |
| Resilience/performance | low-end Android, 2G/high latency/offline, app kill/restart, GPS loss/spoof, upload interruption, provider outage, worker crash, queue backlog, load/soak |
| Security/privacy | OWASP API/mobile/web, IDOR, role/resource escalation, session recovery, injection/SSRF/upload abuse, webhook replay, secrets/log leakage, privacy request and retention verification |

## Release-critical scenarios

1. Concurrent Heroes accept one offer: exactly one wins; loser gets a safe conflict.
2. Customer retries creation/payment after timeout: exactly one task/authorization exists.
3. Hero records arrival/start/proof offline, reconnects after server-side cancellation: evidence is retained, illegal status changes are rejected and escalated.
4. Shopping authorization exceeds/undershoots actual receipt: capture is bounded and remainder reconciles automatically.
5. Cancellation at every lifecycle boundary itemizes fee, compensation, and refund; duplicate webhook cannot double-refund.
6. Required proof missing/corrupt/malicious/late cannot complete; authorized customer/admin can review only sanitized media.
7. Auto-completion race with customer dispute resolves deterministically and never releases money incorrectly.
8. Support/KYC/Analytics cannot access Finance actions; cross-user task/chat/location/proof access returns indistinguishable denial.
9. Block/report/SOS works under degraded dependencies, records location/time appropriately, and reaches staffed operations without promising emergency response.
10. Account deletion/export/correction/opt-out covers primary stores, projections, analytics, object storage, vendors, backups policy, and legal holds.

## Quality gates

No critical/high security findings; 100% lifecycle transition/permission matrix tests; contract compatibility tests for every client; zero unexplained payment/payout reconciliation variance; accessibility checks on critical flows; performance budgets agreed from representative devices/networks; restore, rollback, and incident drills passed. Production synthetic tests and dashboards must avoid real payouts, notifications, or safety dispatch.

Requirements: REF-14–21, REF-28, REF-35–45, REF-78–83, REF-88.

# Notifications and email operations

In-app notifications and email delivery are separate mechanisms. A task event can create durable notification/outbox records; clients still need authorized reads and foreground subscriptions/reloads to display them. Notification receipt does not assign work or prove the underlying transition completed.

The email worker is implemented in `apps/admin/lib/task-emails.ts` and exposed through the protected internal task-email HTTP route. Its current templates cover customer submission, customer assignment, worker availability, and admin submission alerts. Jobs are claimed with a lease and processed with a provider; inspect current RPC and worker code before changing retry or scheduling behavior.

Configure a verified sending identity, provider credentials, and the route's internal bearer secret in the server environment. Invocation/scheduling must be established independently: a deployed route does not demonstrate that a scheduler is calling it. Check queued, leased, failed, and completed behavior in a test environment, and avoid duplicate human-facing delivery when replaying jobs.

Provider acceptance is not proof of inbox placement. Diagnose sender verification, suppressed recipients, provider errors, and delivery events separately. Do not expose recipient addresses or message payloads in public logs. The current foreground notification/call experience does not promise OS push or delivery while the application is closed.

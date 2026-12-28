# Deployment checklist

## Before production

- [ ] Product/legal approve service area, prohibited tasks/items, medicine handling, worker classification, cancellation/refund, auto-completion, dispute, tax/GST, payout, and retention policies.
- [ ] Threat model task, payment, location, chat, proof, KYC, admin, and SOS flows; close all critical/high findings.
- [ ] Separate dev/staging/prod accounts, networks, buckets, databases, provider keys, and callback URLs; secrets are managed/rotated, never in source or images.
- [ ] Database migrations are forward/backward compatible, tested on production-scale data, backed up, timed, and have a restore/roll-forward runbook.
- [ ] Payment/KYC/SMS/map provider production approvals, webhook signatures, allowlists, idempotency, timeout/retry/circuit-breaker behavior, and reconciliation are verified.
- [ ] Object uploads enforce MIME/size limits, malware scanning, encryption, non-public ACL, signed expiry, and retention/deletion jobs.
- [ ] Least privilege, MFA, maker-checker finance controls, support redaction, admin audit, and alerting are tested.
- [ ] Rate limits, abuse controls, bot/device risk, GPS anomaly signals, blocked-user matching, and off-platform-payment warnings are enabled.
- [ ] Feature flags default risky/later features off; pricing/category configurations are reviewed, versioned, simulated, and rollbackable.
- [ ] Localization, accessibility, low-end Android, poor-network/offline sync, battery/GPS behavior, image compression, and notification deep links pass QA.
- [ ] SLO dashboards cover API, queue lag, matching time/fill, realtime, payment/payout reconciliation, proof processing, and SOS; alerts have owners/runbooks.
- [ ] Backups and point-in-time recovery are enabled; restore drill, regional failure exercise, queue replay, and provider outage drills pass.
- [ ] Privacy notice, consent/just-in-time notices, account controls, support contacts, terms, prohibited use, safety guidance, and app-store declarations are published.
- [ ] California request intake/identity verification/export/deletion/correction/opt-out workflows and vendor contracts are reviewed by counsel if serving California.
- [ ] Support, trust & safety, finance, incident command, on-call, law-enforcement request, and breach response teams complete rehearsals.

## Release and rollback

- [ ] Record artifact digests, SBOM, dependency/license scan, migration version, config/flag snapshot, approvers, and change ticket.
- [ ] Deploy server backward-compatibly, then workers/admin/apps; canary by internal cohort/city; monitor business and technical guardrails.
- [ ] Run synthetic create→match→proof→complete plus payment authorize/refund and SOS checks without real customer impact.
- [ ] Rollback criteria are explicit. Disable flags/provider traffic first; never roll back a destructive schema migration or erase accepted events.
- [ ] Reconcile payments, payouts, outbox, and task snapshots after rollback; publish incident/customer communication when warranted.

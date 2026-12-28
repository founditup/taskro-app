# Security and California compliance caveats

This is engineering guidance, not legal advice. The reference is India-oriented, while “California compliance” depends on where users/workers are located, entity size, processing purposes, contracts, and current law. California counsel and Indian counsel should separately review the operating model before launch.

## Security baseline

Classify identity/KYC, exact location, emergency contacts, messages, proof, voice/photo/video, payment metadata, device/fraud signals, and worker earnings as sensitive. Minimize collection; purpose-limit access; encrypt in transit/at rest; tokenize payments through a PCI-compliant provider; keep card data out of Taskro systems; use field/bucket separation and tightly scoped service identities. Exact live location should be visible only during the justified task window, coarsened where possible, and retained briefly. KYC/proof access requires audit and short-lived URLs.

Use phishing-resistant MFA for privileged roles, strong session revocation, secure account recovery, webhook signatures, replay protection, input/output encoding, upload isolation/scanning, SSRF defenses, API rate limits, immutable admin/finance logs, dependency and secret scanning, penetration tests, coordinated disclosure, incident response, and tested backups. Do not put sensitive data in logs, analytics, push payloads, URLs, or AI prompts. SOS is not a substitute for emergency services; clearly communicate coverage and failure modes.

## California review topics

- Determine applicability and roles under the CCPA as amended by CPRA; maintain a data inventory, purposes, categories, sources, recipients, retention, and service-provider/contractor contracts.
- Provide notices at collection, a privacy policy, and usable processes for access/know, deletion, correction, portability, and opt-out requests; verify identity proportionately and record responses/deadlines.
- Assess whether ads, cross-context behavioral advertising, analytics, fraud/device data, or precise geolocation constitute sale/sharing or sensitive personal information use requiring “Do Not Sell or Share” and/or “Limit” mechanisms. Honor Global Privacy Control where applicable.
- Apply data minimization, purpose limitation, retention schedules, downstream deletion, non-discrimination, and required security safeguards. Avoid dark patterns and collect opt-in consent where required.
- Treat precise geolocation, account credentials, government identifiers, communications, and financial information with heightened controls. Determine if worker/customer profiling or automated decisions trigger notices, access, opt-out, risk assessment, or human-review duties under laws/rules in force at launch.
- Build age screening and prohibit unsupported minors; if minors are intended, obtain specialist review before collecting data or enabling tasks.
- Maintain breach assessment/notification playbooks and vendor incident obligations. Review California’s reasonable-security and breach statutes independently of CCPA applicability.
- Worker onboarding, matching, ratings, suspension, background/KYC checks, earnings, tips, and location monitoring raise employment, independent-contractor, consumer-reporting, wage, tax, insurance, and platform-work issues beyond privacy law.

Revalidate this document against then-current statutes, regulations, regulator guidance, service regions, and actual data flows before every material launch.

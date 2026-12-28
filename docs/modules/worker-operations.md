# TaskHero operations module

`apps/taskhero/app` provides the separate worker route tree. Much of its implementation is shared under `apps/mobile/src/features/hero`, so a change in the customer workspace can affect the worker build. Keep audience-aware navigation and logout behavior intact.

Workers configure profile details, work location, availability, and service preferences. KYC evidence is optional in the current workflow; evidence submission and a reviewed verification badge are separate. Do not silently reintroduce mandatory Aadhaar/PAN gating when editing onboarding.

Availability lists show dispatchable work, not ownership. The current claim command checks active/online status, current coordinates, task state, approval/payment requirements, and assignment contention. Nearby filtering and server-side eligibility are not identical; read the latest claim implementation before adding a distance promise.

After claiming, work notes remain separate from the customer brief. Required checklist and proof items precede customer confirmation. Completion requires the customer's in-app code, not merely a task-status button or media upload. Wallet/earnings records describe recorded amounts and do not certify bank payout. See the [worker handbook](../handbook/taskhero.md) and [work-notes module](../../apps/mobile/src/features/hero/work-notes/README.md).

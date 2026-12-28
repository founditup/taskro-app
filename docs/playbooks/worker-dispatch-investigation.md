# Investigate missing work in TaskHero

## Separate visibility from eligibility

An availability alert, nearby list entry and successful task claim are different outcomes. First establish whether the task should be dispatchable at all. A submitted or price-accepted task can still await admin approval or manual-payment confirmation.

## Review the handoff

1. Verify the customer task exists in the same environment used by TaskHero.
2. Read approval, pricing acceptance, payment method/state, expiry and assignment under the appropriate authorized account.
3. For manual UPI, confirm Finance actually recorded independently verified receipt; an uploaded screenshot does not release work.
4. Confirm the worker profile is active and its audience is `hero`. Check online availability and fresh foreground GPS when attempting to claim.
5. Compare nearby UI filtering with the current claim RPC. Saved work base, recency limits and straight-line distance filtering do not imply identical server eligibility rules.
6. Reload after a competing claim or a stale list. Another worker can win between discovery and the claim request.

## Do not repair by weakening controls

Do not mark a transfer received without independent evidence, alter task ownership from the browser, or globally expose unapproved requests. Inspect the latest claim/approval migrations before changing eligibility rules: earlier service-radius behavior can be superseded by later approval workflows.

## Verify the result

With isolated fixtures, demonstrate an eligible worker can see and claim released work, while unapproved/payment-pending/unavailable work remains excluded as intended. Confirm the customer sees the assigned worker, and verify a losing claim refreshes correctly.

In-app notification delivery should be checked separately. Foreground subscriptions and persisted notifications do not promise operating-system push when the app is closed.

Related: [TaskHero guide](../handbook/taskhero.md), [worker operations](../modules/worker-operations.md), [claim contract](../api/rpc/claim_task.md).

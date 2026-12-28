# Trace a submitted customer order

## Establish the submission boundary

Ask which app host/route was used and whether it was an explicit demo. Preserve the task number or submitted task-page link when available. A local draft, demo room and live task are different records. If there is no task identifier, inspect the submission result before investigating downstream notifications.

Do not reproduce a real customer's task automatically. Use an isolated account and fixture when investigating form validation, media handling or a failed network response.

## Follow the state

1. Confirm that customer and admin target the same Supabase environment and compatible release.
2. Load the task through the intended authorized session. Inspect its customer, status, pricing/approval state and current version, without exporting unrelated records.
3. Check whether ordered stops and their resolved coordinates were persisted. A task title with an unresolved stop is not a complete submission.
4. Trace the actual submit command: cash and manual pricing have different prerequisites. Read its returned record/error and subsequent refresh behavior.
5. In admin, confirm the account has the correct active membership and that queue filters match the current approval/pricing state.
6. Follow authorized task history and pricing entries to distinguish submission, offered price, customer acceptance, approval and worker release.

## Recover carefully

If the network response was ambiguous, reload before resubmitting. A successful earlier mutation can make a retry stale or duplicate. If admin visibility is missing, compare ownership/membership and current policy rather than adding global SELECT access.

For an actual rejected submission, preserve the draft and let the customer correct the specific missing field or invalid location. For a valid submitted task hidden by a UI filter, repair the query/filter and verify it with both customer and operator accounts.

## Acceptance evidence

Verify a disposable live request appears in the expected admin queue with the same brief, stop order, schedule and media metadata. Confirm unrelated accounts cannot read private task evidence. Demonstrate the next step explicitly; the presence of an email or notification alone does not prove approval or assignment.

Related: [booking module](../modules/booking.md), [API workflow](../api/workflows.md), [120-operation catalog](../api/operations/README.md).

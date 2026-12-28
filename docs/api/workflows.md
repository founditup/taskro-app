# API workflow recipes

These recipes describe operation order, not standalone scripts that can be executed using synthetic IDs. Use role-specific sessions, current versions, and a database with the matching migrations. Read individual RPC guards before integration.

## Submit, review, and release a task

1. Build and validate the customer draft through the current application data layer; preserve ordered resolved stops and attachment metadata.
2. Submit using the current cash/manual-pricing path: `submit_cash_task` or `submit_manual_pricing`. Do not call both because their names look related.
3. Operations loads the authorized task and offers pricing with `admin_price_task`. The same admin command can ask a question using a null amount and nonempty message; `respond_task_price` is the customer response command.
4. Customer responds to the current offer with `respond_task_price`. Acceptance does not substitute for `admin_approve_task`.
5. Operations approves against the current task version. For manual UPI, retain payment-pending state until Finance independently confirms receipt through `admin_record_offline_payment`.
6. Worker availability/online/location prerequisites and task dispatch prerequisites are checked before `claim_task`. Read the task after claiming to establish the assigned worker.

Cash and UPI do not have identical release prerequisites. Legacy quote selection through `accept_task_quote` is a distinct workflow; do not mix it into manual admin pricing without checking current UI and SQL behavior.

## Perform and complete work

Use `transition_task_status` only for allowed actor/state transitions and current versions. Complete required items with `complete_task_checklist_item`; upload proof and persist its metadata through the permitted feature path. Save worker-authored detail with `save_task_hero_work_notes`, passing the note's version rather than the task's version.

After proof and review, the customer requests a code through `request_task_completion_code` and can inspect status through `task_completion_code_status`. The assigned TaskHero calls `complete_task_with_code`. Expiry, replacement limits, incorrect-code lockout, and task prerequisites are enforced server-side. Completion does not itself pay the worker.

## Task and connection communication

Read `task_communication_access` before offering task communication actions. Task call signaling uses `start_task_call`, `answer_task_call`, and `end_task_call` as implemented. Direct connections have a separate `start_connection_call` command; answering/ending those calls currently uses permitted `connection_calls` updates in its feature service rather than invented answer/end RPCs. Persisted messages and uploads use their table/Storage services, not a custom HTTP send-message endpoint.

## Admin receiving instructions and demo rooms

`admin_save_offline_payment_settings` has two retained overloads. The six-argument variant preserves the current QR path; the seven-argument variant can set/clear it. Match the exact keys and distinguish upload/preview from publication.

`create_demo_room`, `read_demo_room`, `update_demo_room`, and `admin_demo_requests` support explicit sample workflows. They are not production task submission or payment-confirmation APIs. Carry the demo version to updates and preserve the sample/expiry semantics shown by current source.

# Per-endpoint Supabase RPC catalog

Generated source contract: **34 paths / 35 authenticated signatures**, traced to **42 application call sites**. The settings command has two retained overloads.

[API handbook](../README.md) · [Full source/grant inventory](../../reference/supabase-rpc.md) · [Workflow recipes](../workflows.md)

Every endpoint page includes exact argument/default tables, minimal cURL and JavaScript request shapes, source-observed grants/guards, return-schema limitations, definition history, and application call sites. Examples are synthetic and not executed; they do not supply a valid task fixture or authorize a mutation.

| Endpoint (POST) | Signatures | App call sites | Purpose / integration boundary |
| --- | --- | --- | --- |
| [`/rpc/accept_task_quote`](accept_task_quote.md) | 1 | 1 | Select an available task quote through the existing quote-selection workflow. This is distinct from accepting a manual admin pricing offer. |
| [`/rpc/admin_approve_task`](admin_approve_task.md) | 1 | 1 | Approve an operations-reviewed task. Approval and customer pricing acceptance are separate; manual UPI can remain payment pending until confirmed receipt. |
| [`/rpc/admin_demo_requests`](admin_demo_requests.md) | 1 | 1 | List sample request rooms for the authorized admin demo workspace. This is not the production task queue. |
| [`/rpc/admin_price_task`](admin_price_task.md) | 1 | 1 | Offer an amount in paise or send an operations pricing question. A null amount and a nonempty message represent the question path in the current admin helper. |
| [`/rpc/admin_record_offline_payment`](admin_record_offline_payment.md) | 1 | 1 | Record independently verified manual payment receipt using the required amount, reference, private proof path, and note. This is not gateway capture or proof of an automated bank transfer. |
| [`/rpc/admin_review_hero`](admin_review_hero.md) | 1 | 1 | Record an authorized human review of submitted worker identity evidence. Optional KYC and worker eligibility remain separate concepts. |
| [`/rpc/admin_review_provider`](admin_review_provider.md) | 1 | 1 | Review a business service-provider profile using the current moderation status and note rules. |
| [`/rpc/admin_save_category`](admin_save_category.md) | 1 | 1 | Create or update catalog category fields through the authorized administration command. Review current ID/upsert and slug rules in source. |
| [`/rpc/admin_save_offline_payment_settings`](admin_save_offline_payment_settings.md) | 2 | 1 | Save company receiving instructions and publication state. The retained six-argument overload preserves the current QR path; the seven-argument overload can set or clear it. |
| [`/rpc/admin_set_ticket_status`](admin_set_ticket_status.md) | 1 | 1 | Change a support ticket status under the current support/operations membership and status rules. |
| [`/rpc/answer_task_call`](answer_task_call.md) | 1 | 1 | Accept a task-linked call through its server-side signaling command. This does not guarantee WebRTC media connectivity. |
| [`/rpc/available_task_stop_coordinates`](available_task_stop_coordinates.md) | 1 | 2 | Read the stop coordinates currently visible to the worker dispatch workflow. Visibility is controlled by the function and current task eligibility rules. |
| [`/rpc/claim_task`](claim_task.md) | 1 | 1 | Attempt to claim dispatchable unassigned work with the caller’s current coordinates. The command arbitrates competing claims and validates current worker/task prerequisites. |
| [`/rpc/complete_task_checklist_item`](complete_task_checklist_item.md) | 1 | 1 | Complete an allowed checklist item for the current task participant/workflow. Checklist completion alone does not complete the task. |
| [`/rpc/complete_task_with_code`](complete_task_with_code.md) | 1 | 1 | Verify the customer-provided completion code against the current task version and completion prerequisites. Inspect JSON business failures even when transport succeeds. |
| [`/rpc/create_demo_room`](create_demo_room.md) | 1 | 1 | Create an explicit shared sample room. The JSON state has application-specific validation; an arbitrary object is not necessarily a valid sample. |
| [`/rpc/end_task_call`](end_task_call.md) | 1 | 1 | End an accessible task-linked call. Task calls and direct-connection calls have different signaling services. |
| [`/rpc/read_demo_room`](read_demo_room.md) | 1 | 4 | Read a shared sample room under its current access and expiry behavior; it is not a production task record. |
| [`/rpc/request_task_completion_code`](request_task_completion_code.md) | 1 | 1 | Issue a customer-visible task completion code after the required workflow state. Expiry, replacement limits, and lockout apply; never log the returned code. |
| [`/rpc/respond_task_price`](respond_task_price.md) | 1 | 1 | Let the owning customer accept, reject, question, or answer the current pricing entry as permitted by its state. The entry ID must match the current conversation. |
| [`/rpc/save_task_hero_work_notes`](save_task_hero_work_notes.md) | 1 | 1 | Save assigned-worker-authored detail separately from the original customer brief. The expected version belongs to the work-note record, not the task. |
| [`/rpc/start_connection_call`](start_connection_call.md) | 1 | 1 | Create voice/video call signaling for an accepted direct connection using a caller-session UUID. Direct answer/end operations use the separate table service in the current implementation. |
| [`/rpc/start_task_call`](start_task_call.md) | 1 | 1 | Create voice/video call signaling within an authorized task conversation; participant and expiry rules still apply. |
| [`/rpc/submit_cash_task`](submit_cash_task.md) | 1 | 1 | Submit the existing validated customer cash draft into the current approval workflow. This command does not create every draft/stops/media record for the caller. |
| [`/rpc/submit_manual_pricing`](submit_manual_pricing.md) | 1 | 1 | Submit an existing manual-pricing draft for operations review. A pending pricing response is not assignment or approval. |
| [`/rpc/task_chat_people`](task_chat_people.md) | 1 | 1 | Read permitted conversation display details for the supplied task IDs. A batch input does not bypass task participation or profile privacy. |
| [`/rpc/task_communication_access`](task_communication_access.md) | 1 | 1 | Read the current task communication capability result before offering chat/call controls. Inspect the actual JSON keys used by the client. |
| [`/rpc/task_completion_code_status`](task_completion_code_status.md) | 1 | 1 | Read the task completion-code state without treating it as a code-issuance request or payout confirmation. |
| [`/rpc/transition_task_status`](transition_task_status.md) | 1 | 4 | Request a permitted actor-aware task transition with optimistic version checking and any transition-specific payload. The status enum is not a list of transitions available to every caller. |
| [`/rpc/update_demo_room`](update_demo_room.md) | 1 | 2 | Update a shared sample state using its current room version. Sample mutations do not place or approve production work. |
| [`/rpc/admin_review_offline_payment_claim`](admin_review_offline_payment_claim.md) | 1 | 0 | Review an offline payment claim through the retained authenticated database interface. No current application call site was found by the source inventory. |
| [`/rpc/admin_save_pricing_rule`](admin_save_pricing_rule.md) | 1 | 0 | Save a retained pricing-rule definition. Schema availability does not establish a live automated pricing engine or current UI support. |
| [`/rpc/admin_submit_offline_payment_claim`](admin_submit_offline_payment_claim.md) | 1 | 0 | Submit an offline payment claim through the retained admin interface. A claim is not confirmed receipt; no current application call site was found. |
| [`/rpc/task_customer_display`](task_customer_display.md) | 1 | 0 | Return permitted customer display text for the task. This does not grant general contact or profile access. |

Private helpers and service-only identity/email worker functions are excluded from this authenticated client catalog. The public references are read-only. For table, Auth, Storage, and Realtime APIs see [managed service surfaces](../supabase-surfaces.md).

Regenerate with `node scripts/generate-api-guides.mjs`; verify with `node scripts/generate-api-guides.mjs --check`. First regenerate the base RPC spec when migrations or application usage change.

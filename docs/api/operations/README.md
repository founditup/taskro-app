<p align="center"><img src="../../../apps/mobile/assets/brand/taskro-logo.png" alt="Taskro — You task, we take care" width="300"></p>

# Taskro: 120 operational API operations

**A curated catalog of 120 source-observed method/path operations across the existing Taskro and Supabase integrations.** Every numbered entry has source evidence, inputs, access requirements, result/recovery notes and a linked detailed contract or source query. No new business endpoint is created by writing this documentation, and none is labeled live-tested.

| Group | Operations | Reference |
| --- | ---: | --- |
| Taskro integration HTTP | 5 | [http guide](http.md) |
| Transactional database commands | 34 | [rpc guide](rpc.md) |
| Direct database record operations | 55 | [postgrest guide](postgrest.md) |
| Authentication operations | 7 | [auth guide](auth.md) |
| Media and object storage operations | 19 | [storage guide](storage.md) |
| **Total** | **120** | [Machine-readable catalog](catalog.json) |

## Counting and verification

One unique HTTP method plus path template counts once. A query with different filters, a second caller/audience, alternate Places modes, another call site, an RPC overload, or a repeated request does not add another operation. Auth and Storage paths are managed Supabase interfaces invoked by current code, not custom Next.js handlers. Table reads and writes remain subject to grants/RLS and current state.

The six documentation-delivery routes, automatic HEAD/OPTIONS, SDK-local session helpers, public-URL formatting helpers and Realtime subscription management are outside this 120-operation count. See [documentation delivery](../http/documentation.md) and [Realtime/service boundaries](../supabase-surfaces.md).

The AST inventory additionally observes 2 quote-proposal storage pairs (`quote-proposal-audio:info`, `quote-proposal-audio:upload`). They are outside this curated edition, remain source-visible, and are covered by the general Storage contract; this catalog does not claim to enumerate every provider capability.

Source-observed means a handler, migration or application SDK call exists. It does not establish remote migration parity, account membership, provider authorization, externally reachable service paths, delivery, settlement, or device acceptance. No production records or credentials are read during generation.

## Complete numbered index

| ID | Operation | Purpose |
| --- | --- | --- |
| [OP-001](http.md#op-001--exchange-a-verified-firebase-identity-for-a-supabase-session) | `POST /api/firebase/session` | Exchange a verified Firebase identity for a Supabase session |
| [OP-002](http.md#op-002--check-firebase-session-cors-origin) | `OPTIONS /api/firebase/session` | Check Firebase session CORS origin |
| [OP-003](http.md#op-003--geocode-autocomplete-or-resolve-a-google-place) | `GET /api/places` | Geocode, autocomplete, or resolve a Google place |
| [OP-004](http.md#op-004--deliver-a-queued-task-email-batch-internal-cron) | `GET /api/internal/task-emails` | Deliver a queued task-email batch (internal cron) |
| [OP-005](http.md#op-005--deliver-a-queued-task-email-batch-post-alias) | `POST /api/internal/task-emails` | Deliver a queued task-email batch (POST alias) |
| [OP-006](rpc.md#op-006--accept_task_quote) | `POST /rest/v1/rpc/accept_task_quote` | accept_task_quote |
| [OP-007](rpc.md#op-007--admin_approve_task) | `POST /rest/v1/rpc/admin_approve_task` | admin_approve_task |
| [OP-008](rpc.md#op-008--admin_demo_requests) | `POST /rest/v1/rpc/admin_demo_requests` | admin_demo_requests |
| [OP-009](rpc.md#op-009--admin_price_task) | `POST /rest/v1/rpc/admin_price_task` | admin_price_task |
| [OP-010](rpc.md#op-010--admin_record_offline_payment) | `POST /rest/v1/rpc/admin_record_offline_payment` | admin_record_offline_payment |
| [OP-011](rpc.md#op-011--admin_review_hero) | `POST /rest/v1/rpc/admin_review_hero` | admin_review_hero |
| [OP-012](rpc.md#op-012--admin_review_provider) | `POST /rest/v1/rpc/admin_review_provider` | admin_review_provider |
| [OP-013](rpc.md#op-013--admin_save_category) | `POST /rest/v1/rpc/admin_save_category` | admin_save_category |
| [OP-014](rpc.md#op-014--admin_save_offline_payment_settings) | `POST /rest/v1/rpc/admin_save_offline_payment_settings` | admin_save_offline_payment_settings |
| [OP-015](rpc.md#op-015--admin_set_ticket_status) | `POST /rest/v1/rpc/admin_set_ticket_status` | admin_set_ticket_status |
| [OP-016](rpc.md#op-016--answer_task_call) | `POST /rest/v1/rpc/answer_task_call` | answer_task_call |
| [OP-017](rpc.md#op-017--available_task_stop_coordinates) | `POST /rest/v1/rpc/available_task_stop_coordinates` | available_task_stop_coordinates |
| [OP-018](rpc.md#op-018--claim_task) | `POST /rest/v1/rpc/claim_task` | claim_task |
| [OP-019](rpc.md#op-019--complete_task_checklist_item) | `POST /rest/v1/rpc/complete_task_checklist_item` | complete_task_checklist_item |
| [OP-020](rpc.md#op-020--complete_task_with_code) | `POST /rest/v1/rpc/complete_task_with_code` | complete_task_with_code |
| [OP-021](rpc.md#op-021--create_demo_room) | `POST /rest/v1/rpc/create_demo_room` | create_demo_room |
| [OP-022](rpc.md#op-022--end_task_call) | `POST /rest/v1/rpc/end_task_call` | end_task_call |
| [OP-023](rpc.md#op-023--read_demo_room) | `POST /rest/v1/rpc/read_demo_room` | read_demo_room |
| [OP-024](rpc.md#op-024--request_task_completion_code) | `POST /rest/v1/rpc/request_task_completion_code` | request_task_completion_code |
| [OP-025](rpc.md#op-025--respond_task_price) | `POST /rest/v1/rpc/respond_task_price` | respond_task_price |
| [OP-026](rpc.md#op-026--save_task_hero_work_notes) | `POST /rest/v1/rpc/save_task_hero_work_notes` | save_task_hero_work_notes |
| [OP-027](rpc.md#op-027--start_connection_call) | `POST /rest/v1/rpc/start_connection_call` | start_connection_call |
| [OP-028](rpc.md#op-028--start_task_call) | `POST /rest/v1/rpc/start_task_call` | start_task_call |
| [OP-029](rpc.md#op-029--submit_cash_task) | `POST /rest/v1/rpc/submit_cash_task` | submit_cash_task |
| [OP-030](rpc.md#op-030--submit_manual_pricing) | `POST /rest/v1/rpc/submit_manual_pricing` | submit_manual_pricing |
| [OP-031](rpc.md#op-031--task_chat_people) | `POST /rest/v1/rpc/task_chat_people` | task_chat_people |
| [OP-032](rpc.md#op-032--task_communication_access) | `POST /rest/v1/rpc/task_communication_access` | task_communication_access |
| [OP-033](rpc.md#op-033--task_completion_code_status) | `POST /rest/v1/rpc/task_completion_code_status` | task_completion_code_status |
| [OP-034](rpc.md#op-034--transition_task_status) | `POST /rest/v1/rpc/transition_task_status` | transition_task_status |
| [OP-035](rpc.md#op-035--update_demo_room) | `POST /rest/v1/rpc/update_demo_room` | update_demo_room |
| [OP-036](rpc.md#op-036--admin_review_offline_payment_claim) | `POST /rest/v1/rpc/admin_review_offline_payment_claim` | admin_review_offline_payment_claim |
| [OP-037](rpc.md#op-037--admin_save_pricing_rule) | `POST /rest/v1/rpc/admin_save_pricing_rule` | admin_save_pricing_rule |
| [OP-038](rpc.md#op-038--admin_submit_offline_payment_claim) | `POST /rest/v1/rpc/admin_submit_offline_payment_claim` | admin_submit_offline_payment_claim |
| [OP-039](rpc.md#op-039--task_customer_display) | `POST /rest/v1/rpc/task_customer_display` | task_customer_display |
| [OP-040](postgrest.md#op-040--insert-addresses) | `POST /rest/v1/addresses` | insert addresses |
| [OP-041](postgrest.md#op-041--select-addresses) | `GET /rest/v1/addresses` | select addresses |
| [OP-042](postgrest.md#op-042--update-addresses) | `PATCH /rest/v1/addresses` | update addresses |
| [OP-043](postgrest.md#op-043--select-admin_memberships) | `GET /rest/v1/admin_memberships` | select admin_memberships |
| [OP-044](postgrest.md#op-044--select-call_sessions) | `GET /rest/v1/call_sessions` | select call_sessions |
| [OP-045](postgrest.md#op-045--insert-call_signals) | `POST /rest/v1/call_signals` | insert call_signals |
| [OP-046](postgrest.md#op-046--select-call_signals) | `GET /rest/v1/call_signals` | select call_signals |
| [OP-047](postgrest.md#op-047--select-categories) | `GET /rest/v1/categories` | select categories |
| [OP-048](postgrest.md#op-048--select-connection_calls) | `GET /rest/v1/connection_calls` | select connection_calls |
| [OP-049](postgrest.md#op-049--update-connection_calls) | `PATCH /rest/v1/connection_calls` | update connection_calls |
| [OP-050](postgrest.md#op-050--select-conversations) | `GET /rest/v1/conversations` | select conversations |
| [OP-051](postgrest.md#op-051--insert-direct_messages) | `POST /rest/v1/direct_messages` | insert direct_messages |
| [OP-052](postgrest.md#op-052--select-direct_messages) | `GET /rest/v1/direct_messages` | select direct_messages |
| [OP-053](postgrest.md#op-053--insert-hero_connections) | `POST /rest/v1/hero_connections` | insert hero_connections |
| [OP-054](postgrest.md#op-054--select-hero_connections) | `GET /rest/v1/hero_connections` | select hero_connections |
| [OP-055](postgrest.md#op-055--update-hero_connections) | `PATCH /rest/v1/hero_connections` | update hero_connections |
| [OP-056](postgrest.md#op-056--insert-hero_locations) | `POST /rest/v1/hero_locations` | insert hero_locations |
| [OP-057](postgrest.md#op-057--select-hero_locations) | `GET /rest/v1/hero_locations` | select hero_locations |
| [OP-058](postgrest.md#op-058--select-hero_profiles) | `GET /rest/v1/hero_profiles` | select hero_profiles |
| [OP-059](postgrest.md#op-059--update-hero_profiles) | `PATCH /rest/v1/hero_profiles` | update hero_profiles |
| [OP-060](postgrest.md#op-060--insert-home_content) | `POST /rest/v1/home_content` | insert home_content |
| [OP-061](postgrest.md#op-061--select-home_content) | `GET /rest/v1/home_content` | select home_content |
| [OP-062](postgrest.md#op-062--update-home_content) | `PATCH /rest/v1/home_content` | update home_content |
| [OP-063](postgrest.md#op-063--insert-messages) | `POST /rest/v1/messages` | insert messages |
| [OP-064](postgrest.md#op-064--select-messages) | `GET /rest/v1/messages` | select messages |
| [OP-065](postgrest.md#op-065--select-notifications) | `GET /rest/v1/notifications` | select notifications |
| [OP-066](postgrest.md#op-066--update-notifications) | `PATCH /rest/v1/notifications` | update notifications |
| [OP-067](postgrest.md#op-067--select-offline_payment_claims) | `GET /rest/v1/offline_payment_claims` | select offline_payment_claims |
| [OP-068](postgrest.md#op-068--select-offline_payment_settings) | `GET /rest/v1/offline_payment_settings` | select offline_payment_settings |
| [OP-069](postgrest.md#op-069--select-payments) | `GET /rest/v1/payments` | select payments |
| [OP-070](postgrest.md#op-070--select-payouts) | `GET /rest/v1/payouts` | select payouts |
| [OP-071](postgrest.md#op-071--select-profiles) | `GET /rest/v1/profiles` | select profiles |
| [OP-072](postgrest.md#op-072--update-profiles) | `PATCH /rest/v1/profiles` | update profiles |
| [OP-073](postgrest.md#op-073--insert-quote_media) | `POST /rest/v1/quote_media` | insert quote_media |
| [OP-074](postgrest.md#op-074--select-quote_media) | `GET /rest/v1/quote_media` | select quote_media |
| [OP-075](postgrest.md#op-075--insert-service_provider_profiles) | `POST /rest/v1/service_provider_profiles` | insert service_provider_profiles |
| [OP-076](postgrest.md#op-076--select-service_provider_profiles) | `GET /rest/v1/service_provider_profiles` | select service_provider_profiles |
| [OP-077](postgrest.md#op-077--insert-support_tickets) | `POST /rest/v1/support_tickets` | insert support_tickets |
| [OP-078](postgrest.md#op-078--select-support_tickets) | `GET /rest/v1/support_tickets` | select support_tickets |
| [OP-079](postgrest.md#op-079--select-task_checklist_items) | `GET /rest/v1/task_checklist_items` | select task_checklist_items |
| [OP-080](postgrest.md#op-080--select-task_events) | `GET /rest/v1/task_events` | select task_events |
| [OP-081](postgrest.md#op-081--select-task_hero_work_notes) | `GET /rest/v1/task_hero_work_notes` | select task_hero_work_notes |
| [OP-082](postgrest.md#op-082--insert-task_media) | `POST /rest/v1/task_media` | insert task_media |
| [OP-083](postgrest.md#op-083--select-task_media) | `GET /rest/v1/task_media` | select task_media |
| [OP-084](postgrest.md#op-084--insert-task_proofs) | `POST /rest/v1/task_proofs` | insert task_proofs |
| [OP-085](postgrest.md#op-085--select-task_proofs) | `GET /rest/v1/task_proofs` | select task_proofs |
| [OP-086](postgrest.md#op-086--insert-task_quotes) | `POST /rest/v1/task_quotes` | insert task_quotes |
| [OP-087](postgrest.md#op-087--select-task_quotes) | `GET /rest/v1/task_quotes` | select task_quotes |
| [OP-088](postgrest.md#op-088--insert-task_stops) | `POST /rest/v1/task_stops` | insert task_stops |
| [OP-089](postgrest.md#op-089--select-task_stops) | `GET /rest/v1/task_stops` | select task_stops |
| [OP-090](postgrest.md#op-090--insert-tasks) | `POST /rest/v1/tasks` | insert tasks |
| [OP-091](postgrest.md#op-091--select-tasks) | `GET /rest/v1/tasks` | select tasks |
| [OP-092](postgrest.md#op-092--select-wallet_balances) | `GET /rest/v1/wallet_balances` | select wallet_balances |
| [OP-093](postgrest.md#op-093--select-wallet_ledger) | `GET /rest/v1/wallet_ledger` | select wallet_ledger |
| [OP-094](postgrest.md#op-094--select-wallets) | `GET /rest/v1/wallets` | select wallets |
| [OP-095](auth.md#op-095--supabase-auth-getuser) | `GET /auth/v1/user` | Supabase Auth getUser |
| [OP-096](auth.md#op-096--supabase-auth-signinwithpassword) | `POST /auth/v1/token?grant_type=password` | Supabase Auth signInWithPassword |
| [OP-097](auth.md#op-097--supabase-auth-signup) | `POST /auth/v1/signup` | Supabase Auth signUp |
| [OP-098](auth.md#op-098--supabase-auth-signout) | `POST /auth/v1/logout` | Supabase Auth signOut |
| [OP-099](auth.md#op-099--supabase-auth-resetpasswordforemail) | `POST /auth/v1/recover` | Supabase Auth resetPasswordForEmail |
| [OP-100](auth.md#op-100--supabase-auth-updateuser) | `PUT /auth/v1/user` | Supabase Auth updateUser |
| [OP-101](auth.md#op-101--supabase-auth-verifyotp) | `POST /auth/v1/verify` | Supabase Auth verifyOtp |
| [OP-102](storage.md#op-102--remove-avatars) | `DELETE /storage/v1/object/avatars` | remove avatars |
| [OP-103](storage.md#op-103--upload-avatars) | `POST /storage/v1/object/avatars/{objectPath}` | upload avatars |
| [OP-104](storage.md#op-104--upload-campaigns) | `POST /storage/v1/object/campaigns/{objectPath}` | upload campaigns |
| [OP-105](storage.md#op-105--createsignedurl-company-payment-qr) | `POST /storage/v1/object/sign/company-payment-qr/{objectPath}` | createSignedUrl company-payment-qr |
| [OP-106](storage.md#op-106--download-company-payment-qr) | `GET /storage/v1/object/company-payment-qr/{objectPath}` | download company-payment-qr |
| [OP-107](storage.md#op-107--upload-company-payment-qr) | `POST /storage/v1/object/company-payment-qr/{objectPath}` | upload company-payment-qr |
| [OP-108](storage.md#op-108--createsignedurl-connection-chat-media) | `POST /storage/v1/object/sign/connection-chat-media/{objectPath}` | createSignedUrl connection-chat-media |
| [OP-109](storage.md#op-109--info-connection-chat-media) | `GET /storage/v1/object/info/connection-chat-media/{objectPath}` | info connection-chat-media |
| [OP-110](storage.md#op-110--upload-connection-chat-media) | `POST /storage/v1/object/connection-chat-media/{objectPath}` | upload connection-chat-media |
| [OP-111](storage.md#op-111--createsignedurl-kyc) | `POST /storage/v1/object/sign/kyc/{objectPath}` | createSignedUrl kyc |
| [OP-112](storage.md#op-112--createsignedurl-offline-payment-proofs) | `POST /storage/v1/object/sign/offline-payment-proofs/{objectPath}` | createSignedUrl offline-payment-proofs |
| [OP-113](storage.md#op-113--upload-offline-payment-proofs) | `POST /storage/v1/object/offline-payment-proofs/{objectPath}` | upload offline-payment-proofs |
| [OP-114](storage.md#op-114--createsignedurl-proofs) | `POST /storage/v1/object/sign/proofs/{objectPath}` | createSignedUrl proofs |
| [OP-115](storage.md#op-115--createsignedurl-task-chat-media) | `POST /storage/v1/object/sign/task-chat-media/{objectPath}` | createSignedUrl task-chat-media |
| [OP-116](storage.md#op-116--info-task-chat-media) | `GET /storage/v1/object/info/task-chat-media/{objectPath}` | info task-chat-media |
| [OP-117](storage.md#op-117--upload-task-chat-media) | `POST /storage/v1/object/task-chat-media/{objectPath}` | upload task-chat-media |
| [OP-118](storage.md#op-118--createsignedurl-task-request-media) | `POST /storage/v1/object/sign/task-request-media/{objectPath}` | createSignedUrl task-request-media |
| [OP-119](storage.md#op-119--remove-task-request-media) | `DELETE /storage/v1/object/task-request-media` | remove task-request-media |
| [OP-120](storage.md#op-120--upload-task-request-media) | `POST /storage/v1/object/task-request-media/{objectPath}` | upload task-request-media |

## Maintain this edition

Run `npm run docs:generate` after reviewing API or query changes; run `npm run docs:check` before publishing. The generator verifies source evidence and the exact 120 unique method/path count, and fails on drift. Review new functionality explicitly rather than inventing entries to maintain a target count.

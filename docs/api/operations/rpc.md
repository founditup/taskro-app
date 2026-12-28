# Transactional database commands

[120-operation index](README.md) · [API handbook](../README.md) · [Error recovery](../errors-and-retries.md)

These operations are observed in checked-in code/migrations. They are not newly implemented endpoints or proof of live deployment/provider permissions. Examples below are source excerpts with application variables, not standalone requests with supplied credentials.

## OP-006 — accept_task_quote

**POST `/rest/v1/rpc/accept_task_quote`**

**Access:** Authenticated EXECUTE observed in migration source; participant/membership/state checks and RLS still apply.

### Inputs and behavior

Exact named JSON arguments, SQL defaults, guards and per-signature examples are documented in the linked endpoint guide.

### Result and recovery

public.tasks

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../rpc/accept_task_quote.md)

### Source evidence

- [supabase/migrations/20261021223920_optional_hero_kyc.sql:112](../../../supabase/migrations/20261021223920_optional_hero_kyc.sql#L112)

Follow the linked endpoint page for exact argument/default tables, overloads, cURL and JavaScript request shapes, SQL guards and result-schema gaps.

## OP-007 — admin_approve_task

**POST `/rest/v1/rpc/admin_approve_task`**

**Access:** Authenticated EXECUTE observed in migration source; participant/membership/state checks and RLS still apply.

### Inputs and behavior

Exact named JSON arguments, SQL defaults, guards and per-signature examples are documented in the linked endpoint guide.

### Result and recovery

public.tasks

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../rpc/admin_approve_task.md)

### Source evidence

- [supabase/migrations/20261225194856_approval_manual_upi.sql:62](../../../supabase/migrations/20261225194856_approval_manual_upi.sql#L62)

Follow the linked endpoint page for exact argument/default tables, overloads, cURL and JavaScript request shapes, SQL guards and result-schema gaps.

## OP-008 — admin_demo_requests

**POST `/rest/v1/rpc/admin_demo_requests`**

**Access:** Authenticated EXECUTE observed in migration source; participant/membership/state checks and RLS still apply.

### Inputs and behavior

Exact named JSON arguments, SQL defaults, guards and per-signature examples are documented in the linked endpoint guide.

### Result and recovery

table(id uuid,state jsonb,version integer,expires_at timestamptz)

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../rpc/admin_demo_requests.md)

### Source evidence

- [supabase/migrations/20261223020000_admin_demo_requests.sql:2](../../../supabase/migrations/20261223020000_admin_demo_requests.sql#L2)

Follow the linked endpoint page for exact argument/default tables, overloads, cURL and JavaScript request shapes, SQL guards and result-schema gaps.

## OP-009 — admin_price_task

**POST `/rest/v1/rpc/admin_price_task`**

**Access:** Authenticated EXECUTE observed in migration source; participant/membership/state checks and RLS still apply.

### Inputs and behavior

Exact named JSON arguments, SQL defaults, guards and per-signature examples are documented in the linked endpoint guide.

### Result and recovery

public.tasks

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../rpc/admin_price_task.md)

### Source evidence

- [supabase/migrations/20261220133919_manual_task_pricing.sql:117](../../../supabase/migrations/20261220133919_manual_task_pricing.sql#L117)

Follow the linked endpoint page for exact argument/default tables, overloads, cURL and JavaScript request shapes, SQL guards and result-schema gaps.

## OP-010 — admin_record_offline_payment

**POST `/rest/v1/rpc/admin_record_offline_payment`**

**Access:** Authenticated EXECUTE observed in migration source; participant/membership/state checks and RLS still apply.

### Inputs and behavior

Exact named JSON arguments, SQL defaults, guards and per-signature examples are documented in the linked endpoint guide.

### Result and recovery

public.tasks

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../rpc/admin_record_offline_payment.md)

### Source evidence

- [supabase/migrations/20261011135409_admin_manual_payment_receipts.sql:34](../../../supabase/migrations/20261011135409_admin_manual_payment_receipts.sql#L34)

Follow the linked endpoint page for exact argument/default tables, overloads, cURL and JavaScript request shapes, SQL guards and result-schema gaps.

## OP-011 — admin_review_hero

**POST `/rest/v1/rpc/admin_review_hero`**

**Access:** Authenticated EXECUTE observed in migration source; participant/membership/state checks and RLS still apply.

### Inputs and behavior

Exact named JSON arguments, SQL defaults, guards and per-signature examples are documented in the linked endpoint guide.

### Result and recovery

public.hero_profiles

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../rpc/admin_review_hero.md)

### Source evidence

- [supabase/migrations/20261005070000_kyc_review_evidence.sql:24](../../../supabase/migrations/20261005070000_kyc_review_evidence.sql#L24)

Follow the linked endpoint page for exact argument/default tables, overloads, cURL and JavaScript request shapes, SQL guards and result-schema gaps.

## OP-012 — admin_review_provider

**POST `/rest/v1/rpc/admin_review_provider`**

**Access:** Authenticated EXECUTE observed in migration source; participant/membership/state checks and RLS still apply.

### Inputs and behavior

Exact named JSON arguments, SQL defaults, guards and per-signature examples are documented in the linked endpoint guide.

### Result and recovery

public.service_provider_profiles

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../rpc/admin_review_provider.md)

### Source evidence

- [supabase/migrations/20261005010000_admin_actions.sql:26](../../../supabase/migrations/20261005010000_admin_actions.sql#L26)

Follow the linked endpoint page for exact argument/default tables, overloads, cURL and JavaScript request shapes, SQL guards and result-schema gaps.

## OP-013 — admin_save_category

**POST `/rest/v1/rpc/admin_save_category`**

**Access:** Authenticated EXECUTE observed in migration source; participant/membership/state checks and RLS still apply.

### Inputs and behavior

Exact named JSON arguments, SQL defaults, guards and per-signature examples are documented in the linked endpoint guide.

### Result and recovery

public.categories

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../rpc/admin_save_category.md)

### Source evidence

- [supabase/migrations/20261021223920_optional_hero_kyc.sql:189](../../../supabase/migrations/20261021223920_optional_hero_kyc.sql#L189)

Follow the linked endpoint page for exact argument/default tables, overloads, cURL and JavaScript request shapes, SQL guards and result-schema gaps.

## OP-014 — admin_save_offline_payment_settings

**POST `/rest/v1/rpc/admin_save_offline_payment_settings`**

**Access:** Authenticated EXECUTE observed in migration source; participant/membership/state checks and RLS still apply.

### Inputs and behavior

Exact named JSON arguments, SQL defaults, guards and per-signature examples are documented in the linked endpoint guide.

### Result and recovery

public.offline_payment_settings or public.offline_payment_settings

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../rpc/admin_save_offline_payment_settings.md)

### Source evidence

- [supabase/migrations/20261011130201_offline_payment_instructions.sql:46](../../../supabase/migrations/20261011130201_offline_payment_instructions.sql#L46)
- [supabase/migrations/20261225190631_company_upi_qr_upload.sql:35](../../../supabase/migrations/20261225190631_company_upi_qr_upload.sql#L35)

Follow the linked endpoint page for exact argument/default tables, overloads, cURL and JavaScript request shapes, SQL guards and result-schema gaps.

## OP-015 — admin_set_ticket_status

**POST `/rest/v1/rpc/admin_set_ticket_status`**

**Access:** Authenticated EXECUTE observed in migration source; participant/membership/state checks and RLS still apply.

### Inputs and behavior

Exact named JSON arguments, SQL defaults, guards and per-signature examples are documented in the linked endpoint guide.

### Result and recovery

public.support_tickets

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../rpc/admin_set_ticket_status.md)

### Source evidence

- [supabase/migrations/20261005010000_admin_actions.sql:50](../../../supabase/migrations/20261005010000_admin_actions.sql#L50)

Follow the linked endpoint page for exact argument/default tables, overloads, cURL and JavaScript request shapes, SQL guards and result-schema gaps.

## OP-016 — answer_task_call

**POST `/rest/v1/rpc/answer_task_call`**

**Access:** Authenticated EXECUTE observed in migration source; participant/membership/state checks and RLS still apply.

### Inputs and behavior

Exact named JSON arguments, SQL defaults, guards and per-signature examples are documented in the linked endpoint guide.

### Result and recovery

void

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../rpc/answer_task_call.md)

### Source evidence

- [supabase/migrations/20261021221524_call_expiry.sql:30](../../../supabase/migrations/20261021221524_call_expiry.sql#L30)

Follow the linked endpoint page for exact argument/default tables, overloads, cURL and JavaScript request shapes, SQL guards and result-schema gaps.

## OP-017 — available_task_stop_coordinates

**POST `/rest/v1/rpc/available_task_stop_coordinates`**

**Access:** Authenticated EXECUTE observed in migration source; participant/membership/state checks and RLS still apply.

### Inputs and behavior

Exact named JSON arguments, SQL defaults, guards and per-signature examples are documented in the linked endpoint guide.

### Result and recovery

table(task_id uuid,sequence_no smallint,latitude numeric,longitude numeric)

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../rpc/available_task_stop_coordinates.md)

### Source evidence

- [supabase/migrations/20261222000000_admin_approval_broadcast.sql:266](../../../supabase/migrations/20261222000000_admin_approval_broadcast.sql#L266)

Follow the linked endpoint page for exact argument/default tables, overloads, cURL and JavaScript request shapes, SQL guards and result-schema gaps.

## OP-018 — claim_task

**POST `/rest/v1/rpc/claim_task`**

**Access:** Authenticated EXECUTE observed in migration source; participant/membership/state checks and RLS still apply.

### Inputs and behavior

Exact named JSON arguments, SQL defaults, guards and per-signature examples are documented in the linked endpoint guide.

### Result and recovery

public.tasks

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../rpc/claim_task.md)

### Source evidence

- [supabase/migrations/20261222000000_admin_approval_broadcast.sql:194](../../../supabase/migrations/20261222000000_admin_approval_broadcast.sql#L194)

Follow the linked endpoint page for exact argument/default tables, overloads, cURL and JavaScript request shapes, SQL guards and result-schema gaps.

## OP-019 — complete_task_checklist_item

**POST `/rest/v1/rpc/complete_task_checklist_item`**

**Access:** Authenticated EXECUTE observed in migration source; participant/membership/state checks and RLS still apply.

### Inputs and behavior

Exact named JSON arguments, SQL defaults, guards and per-signature examples are documented in the linked endpoint guide.

### Result and recovery

public.task_checklist_items

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../rpc/complete_task_checklist_item.md)

### Source evidence

- [supabase/migrations/20261005060000_task_completion_and_chat.sql:25](../../../supabase/migrations/20261005060000_task_completion_and_chat.sql#L25)

Follow the linked endpoint page for exact argument/default tables, overloads, cURL and JavaScript request shapes, SQL guards and result-schema gaps.

## OP-020 — complete_task_with_code

**POST `/rest/v1/rpc/complete_task_with_code`**

**Access:** Authenticated EXECUTE observed in migration source; participant/membership/state checks and RLS still apply.

### Inputs and behavior

Exact named JSON arguments, SQL defaults, guards and per-signature examples are documented in the linked endpoint guide.

### Result and recovery

jsonb

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../rpc/complete_task_with_code.md)

### Source evidence

- [supabase/migrations/20261226010000_task_completion_otp.sql:118](../../../supabase/migrations/20261226010000_task_completion_otp.sql#L118)

Follow the linked endpoint page for exact argument/default tables, overloads, cURL and JavaScript request shapes, SQL guards and result-schema gaps.

## OP-021 — create_demo_room

**POST `/rest/v1/rpc/create_demo_room`**

**Access:** Authenticated EXECUTE observed in migration source; participant/membership/state checks and RLS still apply.

### Inputs and behavior

Exact named JSON arguments, SQL defaults, guards and per-signature examples are documented in the linked endpoint guide.

### Result and recovery

jsonb

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../rpc/create_demo_room.md)

### Source evidence

- [supabase/migrations/20261222010000_shared_demo_rooms.sql:10](../../../supabase/migrations/20261222010000_shared_demo_rooms.sql#L10)

Follow the linked endpoint page for exact argument/default tables, overloads, cURL and JavaScript request shapes, SQL guards and result-schema gaps.

## OP-022 — end_task_call

**POST `/rest/v1/rpc/end_task_call`**

**Access:** Authenticated EXECUTE observed in migration source; participant/membership/state checks and RLS still apply.

### Inputs and behavior

Exact named JSON arguments, SQL defaults, guards and per-signature examples are documented in the linked endpoint guide.

### Result and recovery

void

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../rpc/end_task_call.md)

### Source evidence

- [supabase/migrations/20261021221105_quotes_and_calls.sql:248](../../../supabase/migrations/20261021221105_quotes_and_calls.sql#L248)

Follow the linked endpoint page for exact argument/default tables, overloads, cURL and JavaScript request shapes, SQL guards and result-schema gaps.

## OP-023 — read_demo_room

**POST `/rest/v1/rpc/read_demo_room`**

**Access:** Authenticated EXECUTE observed in migration source; participant/membership/state checks and RLS still apply.

### Inputs and behavior

Exact named JSON arguments, SQL defaults, guards and per-signature examples are documented in the linked endpoint guide.

### Result and recovery

jsonb

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../rpc/read_demo_room.md)

### Source evidence

- [supabase/migrations/20261222010000_shared_demo_rooms.sql:22](../../../supabase/migrations/20261222010000_shared_demo_rooms.sql#L22)

Follow the linked endpoint page for exact argument/default tables, overloads, cURL and JavaScript request shapes, SQL guards and result-schema gaps.

## OP-024 — request_task_completion_code

**POST `/rest/v1/rpc/request_task_completion_code`**

**Access:** Authenticated EXECUTE observed in migration source; participant/membership/state checks and RLS still apply.

### Inputs and behavior

Exact named JSON arguments, SQL defaults, guards and per-signature examples are documented in the linked endpoint guide.

### Result and recovery

jsonb

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../rpc/request_task_completion_code.md)

### Source evidence

- [supabase/migrations/20261226010000_task_completion_otp.sql:69](../../../supabase/migrations/20261226010000_task_completion_otp.sql#L69)

Follow the linked endpoint page for exact argument/default tables, overloads, cURL and JavaScript request shapes, SQL guards and result-schema gaps.

## OP-025 — respond_task_price

**POST `/rest/v1/rpc/respond_task_price`**

**Access:** Authenticated EXECUTE observed in migration source; participant/membership/state checks and RLS still apply.

### Inputs and behavior

Exact named JSON arguments, SQL defaults, guards and per-signature examples are documented in the linked endpoint guide.

### Result and recovery

public.tasks

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../rpc/respond_task_price.md)

### Source evidence

- [supabase/migrations/20261222000000_admin_approval_broadcast.sql:166](../../../supabase/migrations/20261222000000_admin_approval_broadcast.sql#L166)

Follow the linked endpoint page for exact argument/default tables, overloads, cURL and JavaScript request shapes, SQL guards and result-schema gaps.

## OP-026 — save_task_hero_work_notes

**POST `/rest/v1/rpc/save_task_hero_work_notes`**

**Access:** Authenticated EXECUTE observed in migration source; participant/membership/state checks and RLS still apply.

### Inputs and behavior

Exact named JSON arguments, SQL defaults, guards and per-signature examples are documented in the linked endpoint guide.

### Result and recovery

public.task_hero_work_notes

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../rpc/save_task_hero_work_notes.md)

### Source evidence

- [supabase/migrations/20261226034017_hero_work_notes.sql:17](../../../supabase/migrations/20261226034017_hero_work_notes.sql#L17)

Follow the linked endpoint page for exact argument/default tables, overloads, cURL and JavaScript request shapes, SQL guards and result-schema gaps.

## OP-027 — start_connection_call

**POST `/rest/v1/rpc/start_connection_call`**

**Access:** Authenticated EXECUTE observed in migration source; participant/membership/state checks and RLS still apply.

### Inputs and behavior

Exact named JSON arguments, SQL defaults, guards and per-signature examples are documented in the linked endpoint guide.

### Result and recovery

uuid

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../rpc/start_connection_call.md)

### Source evidence

- [supabase/migrations/20261028223654_direct_webrtc_connection_calls.sql:54](../../../supabase/migrations/20261028223654_direct_webrtc_connection_calls.sql#L54)

Follow the linked endpoint page for exact argument/default tables, overloads, cURL and JavaScript request shapes, SQL guards and result-schema gaps.

## OP-028 — start_task_call

**POST `/rest/v1/rpc/start_task_call`**

**Access:** Authenticated EXECUTE observed in migration source; participant/membership/state checks and RLS still apply.

### Inputs and behavior

Exact named JSON arguments, SQL defaults, guards and per-signature examples are documented in the linked endpoint guide.

### Result and recovery

uuid

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../rpc/start_task_call.md)

### Source evidence

- [supabase/migrations/20261021221524_call_expiry.sql:2](../../../supabase/migrations/20261021221524_call_expiry.sql#L2)

Follow the linked endpoint page for exact argument/default tables, overloads, cURL and JavaScript request shapes, SQL guards and result-schema gaps.

## OP-029 — submit_cash_task

**POST `/rest/v1/rpc/submit_cash_task`**

**Access:** Authenticated EXECUTE observed in migration source; participant/membership/state checks and RLS still apply.

### Inputs and behavior

Exact named JSON arguments, SQL defaults, guards and per-signature examples are documented in the linked endpoint guide.

### Result and recovery

public.tasks

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../rpc/submit_cash_task.md)

### Source evidence

- [supabase/migrations/20261222000000_admin_approval_broadcast.sql:66](../../../supabase/migrations/20261222000000_admin_approval_broadcast.sql#L66)

Follow the linked endpoint page for exact argument/default tables, overloads, cURL and JavaScript request shapes, SQL guards and result-schema gaps.

## OP-030 — submit_manual_pricing

**POST `/rest/v1/rpc/submit_manual_pricing`**

**Access:** Authenticated EXECUTE observed in migration source; participant/membership/state checks and RLS still apply.

### Inputs and behavior

Exact named JSON arguments, SQL defaults, guards and per-signature examples are documented in the linked endpoint guide.

### Result and recovery

public.tasks

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../rpc/submit_manual_pricing.md)

### Source evidence

- [supabase/migrations/20261222000000_admin_approval_broadcast.sql:151](../../../supabase/migrations/20261222000000_admin_approval_broadcast.sql#L151)

Follow the linked endpoint page for exact argument/default tables, overloads, cURL and JavaScript request shapes, SQL guards and result-schema gaps.

## OP-031 — task_chat_people

**POST `/rest/v1/rpc/task_chat_people`**

**Access:** Authenticated EXECUTE observed in migration source; participant/membership/state checks and RLS still apply.

### Inputs and behavior

Exact named JSON arguments, SQL defaults, guards and per-signature examples are documented in the linked endpoint guide.

### Result and recovery

table(task_id uuid,full_name text,avatar_path text)

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../rpc/task_chat_people.md)

### Source evidence

- [supabase/migrations/20261028224737_call_notifications_profile_photos.sql:27](../../../supabase/migrations/20261028224737_call_notifications_profile_photos.sql#L27)

Follow the linked endpoint page for exact argument/default tables, overloads, cURL and JavaScript request shapes, SQL guards and result-schema gaps.

## OP-032 — task_communication_access

**POST `/rest/v1/rpc/task_communication_access`**

**Access:** Authenticated EXECUTE observed in migration source; participant/membership/state checks and RLS still apply.

### Inputs and behavior

Exact named JSON arguments, SQL defaults, guards and per-signature examples are documented in the linked endpoint guide.

### Result and recovery

jsonb

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../rpc/task_communication_access.md)

### Source evidence

- [supabase/migrations/20261021225926_task_chat_attachments.sql:35](../../../supabase/migrations/20261021225926_task_chat_attachments.sql#L35)

Follow the linked endpoint page for exact argument/default tables, overloads, cURL and JavaScript request shapes, SQL guards and result-schema gaps.

## OP-033 — task_completion_code_status

**POST `/rest/v1/rpc/task_completion_code_status`**

**Access:** Authenticated EXECUTE observed in migration source; participant/membership/state checks and RLS still apply.

### Inputs and behavior

Exact named JSON arguments, SQL defaults, guards and per-signature examples are documented in the linked endpoint guide.

### Result and recovery

jsonb

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../rpc/task_completion_code_status.md)

### Source evidence

- [supabase/migrations/20261226010000_task_completion_otp.sql:174](../../../supabase/migrations/20261226010000_task_completion_otp.sql#L174)

Follow the linked endpoint page for exact argument/default tables, overloads, cURL and JavaScript request shapes, SQL guards and result-schema gaps.

## OP-034 — transition_task_status

**POST `/rest/v1/rpc/transition_task_status`**

**Access:** Authenticated EXECUTE observed in migration source; participant/membership/state checks and RLS still apply.

### Inputs and behavior

Exact named JSON arguments, SQL defaults, guards and per-signature examples are documented in the linked endpoint guide.

### Result and recovery

public.tasks

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../rpc/transition_task_status.md)

### Source evidence

- [supabase/migrations/20261226010000_task_completion_otp.sql:214](../../../supabase/migrations/20261226010000_task_completion_otp.sql#L214)

Follow the linked endpoint page for exact argument/default tables, overloads, cURL and JavaScript request shapes, SQL guards and result-schema gaps.

## OP-035 — update_demo_room

**POST `/rest/v1/rpc/update_demo_room`**

**Access:** Authenticated EXECUTE observed in migration source; participant/membership/state checks and RLS still apply.

### Inputs and behavior

Exact named JSON arguments, SQL defaults, guards and per-signature examples are documented in the linked endpoint guide.

### Result and recovery

jsonb

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../rpc/update_demo_room.md)

### Source evidence

- [supabase/migrations/20261222010000_shared_demo_rooms.sql:30](../../../supabase/migrations/20261222010000_shared_demo_rooms.sql#L30)

Follow the linked endpoint page for exact argument/default tables, overloads, cURL and JavaScript request shapes, SQL guards and result-schema gaps.

## OP-036 — admin_review_offline_payment_claim

**POST `/rest/v1/rpc/admin_review_offline_payment_claim`**

**Access:** Authenticated EXECUTE observed in migration source; participant/membership/state checks and RLS still apply.

### Inputs and behavior

Exact named JSON arguments, SQL defaults, guards and per-signature examples are documented in the linked endpoint guide.

### Result and recovery

public.offline_payment_claims

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../rpc/admin_review_offline_payment_claim.md)

### Source evidence

- [supabase/migrations/20261011130201_offline_payment_instructions.sql:94](../../../supabase/migrations/20261011130201_offline_payment_instructions.sql#L94)

Follow the linked endpoint page for exact argument/default tables, overloads, cURL and JavaScript request shapes, SQL guards and result-schema gaps.

## OP-037 — admin_save_pricing_rule

**POST `/rest/v1/rpc/admin_save_pricing_rule`**

**Access:** Authenticated EXECUTE observed in migration source; participant/membership/state checks and RLS still apply.

### Inputs and behavior

Exact named JSON arguments, SQL defaults, guards and per-signature examples are documented in the linked endpoint guide.

### Result and recovery

public.pricing_rules

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../rpc/admin_save_pricing_rule.md)

### Source evidence

- [supabase/migrations/20261005020000_admin_catalog.sql:30](../../../supabase/migrations/20261005020000_admin_catalog.sql#L30)

Follow the linked endpoint page for exact argument/default tables, overloads, cURL and JavaScript request shapes, SQL guards and result-schema gaps.

## OP-038 — admin_submit_offline_payment_claim

**POST `/rest/v1/rpc/admin_submit_offline_payment_claim`**

**Access:** Authenticated EXECUTE observed in migration source; participant/membership/state checks and RLS still apply.

### Inputs and behavior

Exact named JSON arguments, SQL defaults, guards and per-signature examples are documented in the linked endpoint guide.

### Result and recovery

public.offline_payment_claims

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../rpc/admin_submit_offline_payment_claim.md)

### Source evidence

- [supabase/migrations/20261011130201_offline_payment_instructions.sql:69](../../../supabase/migrations/20261011130201_offline_payment_instructions.sql#L69)

Follow the linked endpoint page for exact argument/default tables, overloads, cURL and JavaScript request shapes, SQL guards and result-schema gaps.

## OP-039 — task_customer_display

**POST `/rest/v1/rpc/task_customer_display`**

**Access:** Authenticated EXECUTE observed in migration source; participant/membership/state checks and RLS still apply.

### Inputs and behavior

Exact named JSON arguments, SQL defaults, guards and per-signature examples are documented in the linked endpoint guide.

### Result and recovery

text

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../rpc/task_customer_display.md)

### Source evidence

- [supabase/migrations/20261021221557_private_task_contact.sql:5](../../../supabase/migrations/20261021221557_private_task_contact.sql#L5)

Follow the linked endpoint page for exact argument/default tables, overloads, cURL and JavaScript request shapes, SQL guards and result-schema gaps.

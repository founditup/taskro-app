# Database, Auth and Storage reference sheets

This index opens 81 focused reference sheets for the existing managed-service operations: **55 database record operations, 7 Auth operations and 19 Storage operations**. Each sheet includes observed input expressions, context and access requirements, response handling, all source call sites, recovery guidance and suggested acceptance cases.

These pages extend the existing [120-operation catalog](../operations/README.md). They do not increase the implemented endpoint count or assert that provider/live acceptance has passed. Taskro HTTP and RPC commands already have their own detailed guides.

## postgrest

| Reference sheet | Wire operation |
| --- | --- |
| [OP-040: insert addresses](op-040-postgrest-insert-addresses.md) | `POST /rest/v1/addresses` |
| [OP-041: select addresses](op-041-postgrest-select-addresses.md) | `GET /rest/v1/addresses` |
| [OP-042: update addresses](op-042-postgrest-update-addresses.md) | `PATCH /rest/v1/addresses` |
| [OP-043: select admin_memberships](op-043-postgrest-select-admin_memberships.md) | `GET /rest/v1/admin_memberships` |
| [OP-044: select call_sessions](op-044-postgrest-select-call_sessions.md) | `GET /rest/v1/call_sessions` |
| [OP-045: insert call_signals](op-045-postgrest-insert-call_signals.md) | `POST /rest/v1/call_signals` |
| [OP-046: select call_signals](op-046-postgrest-select-call_signals.md) | `GET /rest/v1/call_signals` |
| [OP-047: select categories](op-047-postgrest-select-categories.md) | `GET /rest/v1/categories` |
| [OP-048: select connection_calls](op-048-postgrest-select-connection_calls.md) | `GET /rest/v1/connection_calls` |
| [OP-049: update connection_calls](op-049-postgrest-update-connection_calls.md) | `PATCH /rest/v1/connection_calls` |
| [OP-050: select conversations](op-050-postgrest-select-conversations.md) | `GET /rest/v1/conversations` |
| [OP-051: insert direct_messages](op-051-postgrest-insert-direct_messages.md) | `POST /rest/v1/direct_messages` |
| [OP-052: select direct_messages](op-052-postgrest-select-direct_messages.md) | `GET /rest/v1/direct_messages` |
| [OP-053: insert hero_connections](op-053-postgrest-insert-hero_connections.md) | `POST /rest/v1/hero_connections` |
| [OP-054: select hero_connections](op-054-postgrest-select-hero_connections.md) | `GET /rest/v1/hero_connections` |
| [OP-055: update hero_connections](op-055-postgrest-update-hero_connections.md) | `PATCH /rest/v1/hero_connections` |
| [OP-056: insert hero_locations](op-056-postgrest-insert-hero_locations.md) | `POST /rest/v1/hero_locations` |
| [OP-057: select hero_locations](op-057-postgrest-select-hero_locations.md) | `GET /rest/v1/hero_locations` |
| [OP-058: select hero_profiles](op-058-postgrest-select-hero_profiles.md) | `GET /rest/v1/hero_profiles` |
| [OP-059: update hero_profiles](op-059-postgrest-update-hero_profiles.md) | `PATCH /rest/v1/hero_profiles` |
| [OP-060: insert home_content](op-060-postgrest-insert-home_content.md) | `POST /rest/v1/home_content` |
| [OP-061: select home_content](op-061-postgrest-select-home_content.md) | `GET /rest/v1/home_content` |
| [OP-062: update home_content](op-062-postgrest-update-home_content.md) | `PATCH /rest/v1/home_content` |
| [OP-063: insert messages](op-063-postgrest-insert-messages.md) | `POST /rest/v1/messages` |
| [OP-064: select messages](op-064-postgrest-select-messages.md) | `GET /rest/v1/messages` |
| [OP-065: select notifications](op-065-postgrest-select-notifications.md) | `GET /rest/v1/notifications` |
| [OP-066: update notifications](op-066-postgrest-update-notifications.md) | `PATCH /rest/v1/notifications` |
| [OP-067: select offline_payment_claims](op-067-postgrest-select-offline_payment_claims.md) | `GET /rest/v1/offline_payment_claims` |
| [OP-068: select offline_payment_settings](op-068-postgrest-select-offline_payment_settings.md) | `GET /rest/v1/offline_payment_settings` |
| [OP-069: select payments](op-069-postgrest-select-payments.md) | `GET /rest/v1/payments` |
| [OP-070: select payouts](op-070-postgrest-select-payouts.md) | `GET /rest/v1/payouts` |
| [OP-071: select profiles](op-071-postgrest-select-profiles.md) | `GET /rest/v1/profiles` |
| [OP-072: update profiles](op-072-postgrest-update-profiles.md) | `PATCH /rest/v1/profiles` |
| [OP-073: insert quote_media](op-073-postgrest-insert-quote_media.md) | `POST /rest/v1/quote_media` |
| [OP-074: select quote_media](op-074-postgrest-select-quote_media.md) | `GET /rest/v1/quote_media` |
| [OP-075: insert service_provider_profiles](op-075-postgrest-insert-service_provider_profiles.md) | `POST /rest/v1/service_provider_profiles` |
| [OP-076: select service_provider_profiles](op-076-postgrest-select-service_provider_profiles.md) | `GET /rest/v1/service_provider_profiles` |
| [OP-077: insert support_tickets](op-077-postgrest-insert-support_tickets.md) | `POST /rest/v1/support_tickets` |
| [OP-078: select support_tickets](op-078-postgrest-select-support_tickets.md) | `GET /rest/v1/support_tickets` |
| [OP-079: select task_checklist_items](op-079-postgrest-select-task_checklist_items.md) | `GET /rest/v1/task_checklist_items` |
| [OP-080: select task_events](op-080-postgrest-select-task_events.md) | `GET /rest/v1/task_events` |
| [OP-081: select task_hero_work_notes](op-081-postgrest-select-task_hero_work_notes.md) | `GET /rest/v1/task_hero_work_notes` |
| [OP-082: insert task_media](op-082-postgrest-insert-task_media.md) | `POST /rest/v1/task_media` |
| [OP-083: select task_media](op-083-postgrest-select-task_media.md) | `GET /rest/v1/task_media` |
| [OP-084: insert task_proofs](op-084-postgrest-insert-task_proofs.md) | `POST /rest/v1/task_proofs` |
| [OP-085: select task_proofs](op-085-postgrest-select-task_proofs.md) | `GET /rest/v1/task_proofs` |
| [OP-086: insert task_quotes](op-086-postgrest-insert-task_quotes.md) | `POST /rest/v1/task_quotes` |
| [OP-087: select task_quotes](op-087-postgrest-select-task_quotes.md) | `GET /rest/v1/task_quotes` |
| [OP-088: insert task_stops](op-088-postgrest-insert-task_stops.md) | `POST /rest/v1/task_stops` |
| [OP-089: select task_stops](op-089-postgrest-select-task_stops.md) | `GET /rest/v1/task_stops` |
| [OP-090: insert tasks](op-090-postgrest-insert-tasks.md) | `POST /rest/v1/tasks` |
| [OP-091: select tasks](op-091-postgrest-select-tasks.md) | `GET /rest/v1/tasks` |
| [OP-092: select wallet_balances](op-092-postgrest-select-wallet_balances.md) | `GET /rest/v1/wallet_balances` |
| [OP-093: select wallet_ledger](op-093-postgrest-select-wallet_ledger.md) | `GET /rest/v1/wallet_ledger` |
| [OP-094: select wallets](op-094-postgrest-select-wallets.md) | `GET /rest/v1/wallets` |

## auth

| Reference sheet | Wire operation |
| --- | --- |
| [OP-095: Supabase Auth getUser](op-095-auth-getUser-session.md) | `GET /auth/v1/user` |
| [OP-096: Supabase Auth signInWithPassword](op-096-auth-signInWithPassword-session.md) | `POST /auth/v1/token?grant_type=password` |
| [OP-097: Supabase Auth signUp](op-097-auth-signUp-session.md) | `POST /auth/v1/signup` |
| [OP-098: Supabase Auth signOut](op-098-auth-signOut-session.md) | `POST /auth/v1/logout` |
| [OP-099: Supabase Auth resetPasswordForEmail](op-099-auth-resetPasswordForEmail-session.md) | `POST /auth/v1/recover` |
| [OP-100: Supabase Auth updateUser](op-100-auth-updateUser-session.md) | `PUT /auth/v1/user` |
| [OP-101: Supabase Auth verifyOtp](op-101-auth-verifyOtp-session.md) | `POST /auth/v1/verify` |

## storage

| Reference sheet | Wire operation |
| --- | --- |
| [OP-102: remove avatars](op-102-storage-remove-avatars.md) | `DELETE /storage/v1/object/avatars` |
| [OP-103: upload avatars](op-103-storage-upload-avatars.md) | `POST /storage/v1/object/avatars/{objectPath}` |
| [OP-104: upload campaigns](op-104-storage-upload-campaigns.md) | `POST /storage/v1/object/campaigns/{objectPath}` |
| [OP-105: createSignedUrl company-payment-qr](op-105-storage-createSignedUrl-company-payment-qr.md) | `POST /storage/v1/object/sign/company-payment-qr/{objectPath}` |
| [OP-106: download company-payment-qr](op-106-storage-download-company-payment-qr.md) | `GET /storage/v1/object/company-payment-qr/{objectPath}` |
| [OP-107: upload company-payment-qr](op-107-storage-upload-company-payment-qr.md) | `POST /storage/v1/object/company-payment-qr/{objectPath}` |
| [OP-108: createSignedUrl connection-chat-media](op-108-storage-createSignedUrl-connection-chat-media.md) | `POST /storage/v1/object/sign/connection-chat-media/{objectPath}` |
| [OP-109: info connection-chat-media](op-109-storage-info-connection-chat-media.md) | `GET /storage/v1/object/info/connection-chat-media/{objectPath}` |
| [OP-110: upload connection-chat-media](op-110-storage-upload-connection-chat-media.md) | `POST /storage/v1/object/connection-chat-media/{objectPath}` |
| [OP-111: createSignedUrl kyc](op-111-storage-createSignedUrl-kyc.md) | `POST /storage/v1/object/sign/kyc/{objectPath}` |
| [OP-112: createSignedUrl offline-payment-proofs](op-112-storage-createSignedUrl-offline-payment-proofs.md) | `POST /storage/v1/object/sign/offline-payment-proofs/{objectPath}` |
| [OP-113: upload offline-payment-proofs](op-113-storage-upload-offline-payment-proofs.md) | `POST /storage/v1/object/offline-payment-proofs/{objectPath}` |
| [OP-114: createSignedUrl proofs](op-114-storage-createSignedUrl-proofs.md) | `POST /storage/v1/object/sign/proofs/{objectPath}` |
| [OP-115: createSignedUrl task-chat-media](op-115-storage-createSignedUrl-task-chat-media.md) | `POST /storage/v1/object/sign/task-chat-media/{objectPath}` |
| [OP-116: info task-chat-media](op-116-storage-info-task-chat-media.md) | `GET /storage/v1/object/info/task-chat-media/{objectPath}` |
| [OP-117: upload task-chat-media](op-117-storage-upload-task-chat-media.md) | `POST /storage/v1/object/task-chat-media/{objectPath}` |
| [OP-118: createSignedUrl task-request-media](op-118-storage-createSignedUrl-task-request-media.md) | `POST /storage/v1/object/sign/task-request-media/{objectPath}` |
| [OP-119: remove task-request-media](op-119-storage-remove-task-request-media.md) | `DELETE /storage/v1/object/task-request-media` |
| [OP-120: upload task-request-media](op-120-storage-upload-task-request-media.md) | `POST /storage/v1/object/task-request-media/{objectPath}` |

## Regeneration

Run `npm run docs:generate` to refresh source inventories and these pages. `npm run docs:check` checks file links and generated drift. A changed catalog edition requires an explicit review of the sheet scope and operation semantics.

# Incident triage

Start with the affected audience, environment, task number, approximate time, and last successful step. Collect a sanitized error and request/correlation identifier when available. Never ask users to post passwords, completion codes, service keys, or private media into a public issue.

| Symptom | First checks |
| --- | --- |
| Customer task missing in admin | Demo versus live route, submission result/task ID, same Supabase project, active admin membership, RLS visibility |
| Task absent from worker list | Admin approval, agreed-price/payment prerequisites, task status, assignment/expiry, worker active/online state, location filters |
| Map visible but no suggestions | `/api/places` response, server key/API restrictions, configured endpoint and origin |
| Label saved without usable pin | Selected suggestion resolution, coordinate validation, persisted stop ordering |
| Message permission denied | Task participation or accepted connection, block state, grants/RLS, attachment ownership |
| Call rings but no media | Camera/mic permission, HTTPS/WebView behavior, peer ICE state and direct-network restrictions |
| Email missing | Outbox state, worker invocation/auth, verified sender configuration, provider response |

Read back the authorized record before retrying an ambiguous write. Do not grant global table access, disable RLS, or mark payments received merely to clear a UI error. Prefer a narrow reproduction in an isolated project, then repair the actual state or access boundary.

After recovery, document cause, affected scope, remediation, verification, and follow-up. Keep customer-identifying details and operational exports in an approved private location rather than this repository.

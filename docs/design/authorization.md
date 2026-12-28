# Authorization and trust boundaries

## Identity and membership

Supabase Auth identifies the caller. An active profile and the configured app audience govern customer/worker entry. Administrative access also requires an active `admin_memberships` record. Signup metadata is not a privilege grant, and a Firebase identity exchange does not create admin membership.

The admin UI filters visible controls, but SQL grants, RLS, and RPC checks must enforce the same restriction for direct callers. Operations, Finance, Support, KYC, and Super Admin do not all have interchangeable mutation rights. The current action matrix is in the [admin handbook](../handbook/admin.md).

## Ownership and state

Apply ownership checks to task records, ordered stops, work notes, media metadata, direct connections, and messages. A previously accepted relationship does not imply access after blocking or a policy change. Signed media URLs are temporary bearer access to one object; do not treat possession of an expired link as an enduring permission.

Task and note versions protect concurrent updates. Authorization must be checked together with workflow prerequisites; a privileged actor can still be blocked by missing customer acceptance, settlement evidence, or completion-code verification.

## Server credentials

Keep provider secrets and service credentials in server configuration. Public Expo/Next.js variables are not secret. Validate cross-origin and internal worker access at their actual entry points. Never grant broader client rights merely to hide a permission-denied error; reproduce the intended participant relationship and repair the narrow policy or workflow.

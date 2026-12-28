# Investigate sign-in and account recovery

## Identify the identity layer

Email/password Supabase login, optional Firebase web identity exchange, profile completion, admin membership and task-completion codes are different flows. Do not interpret a valid Auth identity as permission to enter every application audience.

Record the affected app host, current route, selected login method and sanitized error. Never collect a password, access/refresh token, recovery token hash or completion code through a public issue.

## Trace the flow

1. Confirm that the app points to the intended project and that public configuration was rebuilt into the current bundle.
2. Validate the login input and actual provider response before diagnosing profile navigation.
3. Check the active, undeleted Taskro profile and intended `customer`/`hero` audience. Admin also requires active membership; signup metadata cannot grant it.
4. For recovery, inspect approved redirect URLs, the intended destination app and the supported recovery-session flow. Mail acceptance does not establish inbox delivery.
5. For Firebase, inspect fresh verification and identity ownership/linking conflicts. Do not silently merge different existing accounts or infer native parity from web behavior.
6. After success or sign-out, verify account-scoped data, call listeners and caches do not remain attached to the previous session.

## Recovery safeguards

An expired linking session needs reauthentication. A role mismatch needs the correct app/account or reviewed account administration, not self-editing a role field. A 409 identity conflict requires explicit ownership resolution. Provider/configuration failures should offer the supported email/password path where appropriate rather than endless retries.

Use separate test identities to demonstrate customer, worker and admin boundaries. Verify recovery redirects and privilege denial in the intended environment; a local successful form submission does not validate production email or redirect allowlists.

Related: [authentication handbook](../handbook/authentication.md), [Firebase exchange API](../api/http/firebase-session.md), [security policy](../../SECURITY.md).

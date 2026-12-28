# Authentication and completion codes

## Supabase email and password

Get Help and TaskHero use Supabase Auth sessions, then load the profile and enforce active status and the application's expected customer/hero role. Signup validates the name, password, email, and Indian phone input. The immediate-access signup flow expects a session; a project requiring email confirmation surfaces an error. Check the actual project's Auth settings before making claims about email ownership or onboarding readiness.

Password reset is implemented with `resetPasswordForEmail`, an app-specific recovery redirect, token validation, and a new password form. Email delivery, allowed redirect URLs, and native deep links must be verified per environment. Password change attempts global sign-out; existing access tokens can remain valid until expiry, and failed global revocation is reported.

## Optional Firebase web sign-in

Google and Indian phone SMS OTP are browser implementations in `social.web.ts`. They require the public Firebase configuration, `EXPO_PUBLIC_FIREBASE_SOCIAL_ENABLED=true`, enabled providers/authorized domains, and a working HTTPS session endpoint. Google uses popup with redirect fallback; phone sign-in uses Firebase reCAPTCHA and SMS verification.

The server validates the Firebase identity and exchanges it for a Supabase session. Supabase remains the identity used for database authorization. The server accepts only customer/hero roles, not admin provisioning. Existing-account conflicts require explicit authenticated linking or support; do not treat a matching unverified phone as account ownership.

Native Google and phone OTP are currently unsupported: the non-web implementation disables those options and instructs users to use email/password. Browser support does not prove native provider integration. Firebase public config belongs in client settings; Firebase Admin credentials and Supabase privileged keys stay server-side.

## Admin authorization

Admin email login is separate from customer/TaskHero entry. Access requires an active profile plus database admin membership. Never infer an administrator role from an email address, Firebase login, or editable account metadata.

## Task completion OTP is different

Supabase RPCs `request_task_completion_code`, `task_completion_code_status`, and `complete_task_with_code` implement an in-app completion challenge. It is not Firebase SMS, login, or recovery. Only the owning customer issues the code; the assigned active TaskHero verifies it for a task in `awaiting_confirmation`, with the expected task version and required proof/checklist evidence.

The code is shown in customer screen memory and cleared on navigation/backgrounding; the database stores its hash privately. It expires after ten minutes; issuance has a sixty-second cooldown, and five wrong attempts impose a fifteen-minute lock. Replacement does not erase failed attempts. Successful verification completes work and does not capture funds. Never include codes, tokens, passwords, or private keys in support records or documentation.

## Source reference

See `apps/mobile/src/lib/auth.ts`, `features/firebase`, `data/completion.ts`, `apps/admin/app/api/firebase/session/route.ts`, and migrations `20261226010000_task_completion_otp.sql` and `20261226020000_firebase_auth_identity_links.sql`.

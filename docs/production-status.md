# Taskro production status — 11 October 2026

## 11 October live admin acceptance pass (latest)

- Provisioned one test `super_admin` membership in the correct Supabase project, after verifying the exact account UUID and email. Created separate customer and TaskHero test accounts; their temporary credentials are in the local, mode-600 `outputs/taskro-accounts-2026-10-11.txt` file, not in source or a deployment.
- Redesigned and deployed the admin dashboard at https://taskro-admin.vercel.app (deployment `dpl_Hx411XDx5GDwFPvZX7izSnenYp8V`, READY). Browser sign-in confirmed live RLS-visible data: one test booking, five profiles, one TaskHero, and eight categories. No fabricated activity or financial figures were added.
- Submitted cash-only acceptance booking `TK-3D46F1504038` from the customer account with a ₹100 offer and a title explicitly saying **do not fulfill**. Confirmed it appeared in the customer Home/Tasks/Tracking views and admin overview. After capturing evidence, cancelled it through the new two-step customer control and verified `cancelled` in both the customer timeline and refreshed admin overview. The pending-KYC TaskHero correctly cannot browse or claim work; worker assignment/completion is not yet proven.
- Fixed the customer tracking query to use `task_events.occurred_at` rather than nonexistent `created_at`; verified the deployed task timeline in a browser. Added a two-step pre-assignment cancellation control. Also fixed a TaskHero navigation issue that produced `/hero/undefined` from the KYC shortcut, added explicit KYC/availability routes, and verified the KYC page renders. Session persistence across a full customer-page reload was verified. Final customer/TaskHero deployment `dpl_9Coz6xfSk722qiwx8Wmx2NUjW67S` reached READY and was aliased to https://www.taskro.co.in.
- Captured admin and customer walkthrough recordings; see `outputs/`. The TaskHero recording demonstrates the KYC eligibility gate, not a completed service lifecycle.
- The earlier sections below describe historical checkpoints. Their statements that no admin membership existed have been superseded by this acceptance pass. This is **not** a declaration of launch readiness: maps lack a configured production token, identity review is pending, payments are cash-only and unreconciled, email ownership/recovery is unfinished, and native release builds have not been validated.

## 11 October email-first onboarding

- Replaced phone-based onboarding with a two-path customer/TaskHero welcome screen, original India-focused artwork, and name + email + password registration. No OTP or phone number is requested. The same form supports email/password sign-in.
- Updated the Supabase signup trigger in project `wswztjhjtromzitusjmd` to create customer or TaskHero profiles with optional phone; the equivalent SQL is saved in `supabase/migrations/20261011063037_email_first_signup.sql`.
- Confirmed the project's email autoconfirm setting and tested immediate customer and TaskHero signup, profile creation, sign-out, and password sign-in against the live project. Removed the exact two disposable test accounts and verified their absence.
- Updated account and admin screens to show/use email. No first admin was granted; admin access remains deferred by request.
- Mobile lint, typecheck, unit tests, web export; admin typecheck, tests and build passed. Browser-checked both onboarding variants and the signup form at mobile width.
- Deployed the mobile web app to `taskro/taskroapp` (`dpl_B92y51h1xpwwdhJA2tU8cuWioMcu`) and the updated admin login to `founditups-projects/taskro-admin` (`dpl_3rxLYVgMwy4Z1BHFz6vHnxyBxSj7`). Both reached `READY`; the connected public domain `https://www.taskro.co.in/onboarding`, `https://taskroapp.vercel.app/onboarding`, and `https://taskro-admin.vercel.app/` returned HTTP 200. The customer onboarding UI was also checked in a browser on the live domain.

## 11 October map and tracking work (deployed)

- Added a Mapbox provider for India-filtered place search, driving routes, customer/task maps, and exact-coordinate pin selection in the mobile/web app. Configure `EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN` with a **public** `pk...` token before building. Existing Mappls integration remains the fallback only when its own key is configured; with neither key the UI clearly reports missing map configuration. No Mapbox token was available in the workspace during this change, so real tile loading, geocoding, routing, and native WebView behavior are **not verified**.
- Added explicit foreground TaskHero location sharing on an assigned task. Pings include `task_id`, so the customer tracking query can receive them under existing RLS. Sharing stops when the task screen closes or the user stops it; there is no background tracking. Customer tracking now omits a location pin older than two minutes and says when the last position is stale.
- Verified the configured Supabase project identity and an authorized catalog read (HTTP 200). No schema or production database data was changed. Mobile typecheck, lint, unit tests and web export pass.
- The mobile web app was deployed to the existing `taskro-app` Vercel project as deployment `dpl_9qF36zrLy5JMmt4f4y84qV7mX6J6`. Vercel reported `Ready`, and `/onboarding/sign-in` and `/hero` returned HTTP 200 at `https://taskro-app.vercel.app`. The Mapbox public token is still missing, so the deployed app shows an honest map-configuration state rather than Mapbox tiles. Mapbox must be configured and redeployed before live maps can be claimed.

## Live deployment

- Connected public domain: https://www.taskro.co.in (customer / TaskHero onboarding). The Vercel alias https://taskroapp.vercel.app also serves it. Mapbox remains unconfigured in this project.
- Customer / TaskHero web: https://taskro-app.vercel.app
- Admin web: https://taskro-admin.vercel.app
- Supabase project: `wswztjhjtromzitusjmd`. Database changes were applied through the project-specific Supabase MCP server. No Supabase plugin was used to write project data.
- Both Vercel projects use the Supabase project URL and **publishable** key. No service-role key is embedded in browser or mobile code.

## Implemented and verified

- Name + email + password account creation and email/password login. The current Supabase Auth configuration auto-confirms email, so users enter immediately without OTP. Email ownership is therefore unverified.
- A database trigger creates the account profile and TaskHero profile from sign-up metadata. Public tables use row-level security, and privileged admin actions are guarded by membership checks in database functions.
- Customer catalog, cash task booking with a required offer of at least ₹50, task history/tracking, addresses, business profile, messages, and support use live Supabase records instead of sample activity.
- TaskHero availability, task claiming, progress, proof upload, checklist completion, conversations, KYC submission, support, wallet and earnings screens use live records. A claim creates a private task conversation. Proof submission requires uploaded evidence and moves to customer confirmation; the customer can inspect proof and confirm completion.
- Admin data tables, category editing, KYC review, provider review and support status changes use live data and server-authorized RPCs. KYC approval requires an uploaded private document. Admin membership is intentionally **not assigned** because the user requested setup later.
- The two web applications built and deployed successfully. The production mobile deep-link fallback was tested at `/onboarding`; an unauthenticated `/track` request redirected to onboarding. The admin login page rendered without browser errors.
- Expo SDK package versions were aligned, duplicate `react-native-screens` installs were deduplicated, and a square Taskro icon was added at `apps/mobile/assets/brand/taskro-icon-square.png`. Expo Doctor improved from 16/21 to 19/21 checks.
- A temporary customer account was used to test sign-up, profile creation and a cash booking moving from `draft` to `requested` with a ₹100 offer. That exact task and account were then deleted and verified absent.

## 9 October code update (deployed)

- Customer booking now guards duplicate submission, verifies saved locations, and offers recovery of incomplete drafts. Account Preferences opens from the gear icon, and payment copy describes the actual cash-only flow.
- TaskHeroes can edit their public bio and service distances. Wallet and earnings screens show recorded ledger balances, entries, and payout states, without presenting cash offers as earned money.
- The admin catalog now supports editing existing categories and their descriptions through the existing database-authorized RPC. No admin membership was granted; the user again chose to set up the first admin later.
- Removed a local demo price/coupon seed and stale map route markers. The schema smoke assertion now checks for the live migrated catalog rather than four demo categories.
- The intended `taskro-supabase` MCP entry was added and authenticated for project `wswztjhjtromzitusjmd`. The Supabase plugin exposed in this task points at a different project, so it was not used for writes. No live database mutation was made in this update.
- Typecheck, lint, unit tests, mobile web export, and admin production build pass. A dependency override raised `shell-quote` to 1.12.0, removing the critical advisory; the dependency audit still reports 12 moderate and 25 high advisories.
- Both web apps were deployed to the existing Taskro Vercel projects using the previously supplied project-scoped token. The customer/TaskHero deployment is `dpl_2xtt7viCoRjoCoLjQPKFfBhS2PmX` at `https://taskro-app.vercel.app`; the admin deployment is `dpl_BgicvFxi2P7brxjD9ATCC1GgCY5G` at `https://taskro-admin.vercel.app`. Both deployments reached `READY`, and the `/onboarding`, `/onboarding/sign-in`, and admin `/` production routes returned HTTP 200. The connected Vercel plugin account still lacks access to this team; the supplied token worked for the deployment.

## Not launch-complete

- Email ownership is **not verified** because the project currently auto-confirms signup. This is an intentional no-OTP entry flow but creates account-recovery and impersonation risk. Password reset is not implemented.
- No payment gateway, payout processor, cash reconciliation, or financial ledger posting is connected. Cash offers are customer-entered; they are not a platform-calculated final price or guaranteed TaskHero payout. Wallets, payouts and incentives show honest empty/unavailable states.
- A temporary test super-admin exists and the admin dashboard has been exercised. Its password must be rotated and access handed to a named operator before launch. No additional operations/support memberships are provisioned.
- KYC document review is human-operated. Uploading a file does not verify identity automatically.
- Native iOS/Android release builds and Mappls native SDK behavior are **not verified**. The Mappls native plugin requires platform credential files, and native SDKs require a development/release build rather than Expo Go.
- Mapbox on iOS/Android is currently rendered through an Expo Go-compatible WebView, not Mapbox's native SDK. Device performance, permissions, marker tapping, route tiles, token restrictions, and background tracking still need real-device validation before launch. Mapbox public tokens should be restricted appropriately; a web URL-restricted token may not work inside a mobile WebView. Do not put a Mapbox secret token in any `EXPO_PUBLIC_` variable.
- Expo Doctor still reports local CocoaPods unavailable and a warning that checked-in `ios/` and `android/` projects need prebuild synchronization (19/21 checks pass). Do not ship native binaries until the native toolchain and builds pass.
- Dependency audit still reports 12 moderate and 25 high transitive advisories after removing the critical `shell-quote` finding. Remaining findings require targeted review before launch.

## First-admin setup (deferred)

Do not store a password or service-role key in source control. When the user supplies the first admin email address later, have that person register normally, verify the exact `profiles.id` and email in the correct Supabase project, then grant a narrowly scoped row in `public.admin_memberships` using the Supabase MCP. Recheck access and audit logs before approving any TaskHero or provider.

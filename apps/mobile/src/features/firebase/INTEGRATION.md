# Firebase Google + Phone OTP handoff (FINAL scope)

Firebase ONLY provides OPTIONAL Google OAuth and phone SMS OTP sign-in. Existing Supabase email/password login and password reset remain unchanged. Supabase/WebRTC continue tasks, completion OTP, chat, and calls. No Firestore, Firebase email/password primary auth, or migration endpoint is present.

## Main wiring

Mount in shared `apps/mobile/app/onboarding/sign-in.tsx`, inside the unauthenticated email/password form:

```tsx
import { FirebaseSignInOptions } from '../../src/features/firebase/FirebaseSignInOptions';
// under existing email/password buttons; refresh is existing useAuth().refresh
<FirebaseSignInOptions disabled={busy} onAuthenticated={refresh} />
```

Main owns mounting that existing screen. This agent did NOT modify the screen/root/package manifests. Both apps share it. Widget is hidden unless `EXPO_PUBLIC_FIREBASE_SOCIAL_ENABLED=true` and public configuration exists.

Web: Google popup with redirect fallback only if popup-blocked; return result handled on widget mount. Browser session persistence + Firebase popupRedirectResolver configured in client.web.ts. Phone uses invisible Firebase RecaptchaVerifier with real SMS code verification. UI provides phone/name/code, resend cooldown, cleanup, and actionable provider errors. For explicit signed-in linking, main mounts `<FirebaseSignInOptions linkExisting onAuthenticated={refresh} />` in Account. The current Supabase bearer is sent ONLY with linkExisting=true, and the returned Supabase user must match the existing account. Normal sign-in never forwards a preexisting bearer. Native widget deliberately renders null and methods reject unsupported operations: Google/phone native flow has NOT been fabricated using WebViews. Android/iOS continue existing email/password until platform OAuth and app verification flow is configured.

## Server contract

`POST https://taskro-admin.vercel.app/api/firebase/session`
JSON `{idToken,role:'customer'|'hero',name?,phone?}`.
Optional `Authorization: Bearer <existing Supabase access_token>` only for authenticated linking. No passwords, custom Firebase tokens or call grants.

Server verifies Firebase token with Admin public cert validation. Allow ONLY `google.com` or `phone` sign_in_provider. Firebase verified Google email can match existing Supabase email. Existing unverified profile phone cannot auto-link: return 409 requiring existing email/password login then linking; conflicting identities reject. Server privately maps Firebase UID to distinct Supabase UUID, preserves role, returns `{access_token,refresh_token,userId}`. New phone auth internal alias `phone<hash>@taskro.invalid` is not a display/contact email. Main owns suppressing that internal alias in account UI. Provider-facing client validates returned Supabase session UID and sets session through `Supabase.auth.setSession`. Server 422 prompts user full name. Response no-store and CORS intended production app origins, Content-Type and Authorization required.

## Public config

`EXPO_PUBLIC_FIREBASE_API_KEY`, `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN`, `EXPO_PUBLIC_FIREBASE_PROJECT_ID`, `EXPO_PUBLIC_FIREBASE_APP_ID`; optional MESSAGING_SENDER_ID and STORAGE_BUCKET are config only, no push/storage usage. `EXPO_PUBLIC_FIREBASE_SESSION_URL` optional override of admin endpoint. Literal Expo env references retained for inlining. Config belongs to taskro-production. Firebase SDK 12.4.0 installed centrally by main.

## Deployment prerequisites

Enable Google provider and Phone provider; configure OAuth consent/support email, authorized production domains and phone-region policy. Real SMS requires Firebase billing/quota availability and anti-abuse verification. Browser Google redirects require Firebase authDomain hosting/redirect configuration; avoid in-app WebView OAuth. No SDK code can bypass provider activation/domain authorization/billing. Main owns live console setup, admin endpoint and real account verification.

## Retained test-only legacy code

`sessionController.ts`, `token.ts`, and `session.test.cjs` preserve the earlier standalone custom-token controller's race/security tests per instruction. They are NOT exported by index.ts and NOT imported by production social auth or app roots. Do NOT mount the old Supabase-to-Firebase custom-token lifecycle; the final server does not mint Firebase tokens.

## Changed files

New within this folder: config.ts; client.ts (native memory SDK); client.web.ts (browser SDK+resolver); index.ts exports only optional social auth; social.ts (native unavailable stubs+logout); social.web.ts (live SDK flows+Supabase session exchange); FirebaseSignInOptions.tsx (native hidden); FirebaseSignInOptions.web.tsx; sessionController.ts; token.ts; session.test.cjs; social.test.cjs; this document.
Existing `apps/mobile/src/lib/auth.ts`: Firebase error translations plus Firebase+Supabase explicit logout; email/password authentication, signup, password reset and recovery behavior restored/preserved. No sign-in UI/root/package edits. Deleted unfinished primary.ts and SCHEMA.md. No signal transport file was ever created.

Final validation: 29 tests pass (`features/firebase/*.test.cjs` + existing password-reset and profile-completion tests). Customer and TaskHero TypeScript checks pass. Native provider UI remains hidden. Main's console updates report Google/Phone enabled, authorized production domains, India-only SMS, and Spark quota 10 SMS/day; no live SMS was sent by this agent.

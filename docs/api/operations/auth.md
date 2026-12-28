# Authentication operations

[120-operation index](README.md) · [API handbook](../README.md) · [Error recovery](../errors-and-retries.md)

These operations are observed in checked-in code/migrations. They are not newly implemented endpoints or proof of live deployment/provider permissions. Examples below are source excerpts with application variables, not standalone requests with supplied credentials.

## OP-095 — Supabase Auth getUser

**GET `/auth/v1/user`**

**Access:** Use the current SDK session or exact verification exchange permitted by the caller; never use service credentials in a client.

### Inputs and behavior

Current access token; the SDK resolves the configured session unless a token is explicitly supplied.

### Result and recovery

SDK data.user or an authentication error; validate active Taskro profile separately.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../authentication.md)

### Source evidence

- [apps/admin/app/api/firebase/session/route.ts:61](../../../apps/admin/app/api/firebase/session/route.ts#L61)
- [apps/admin/lib/supabase.ts:21](../../../apps/admin/lib/supabase.ts#L21)
- [apps/mobile/app/account.tsx:49](../../../apps/mobile/app/account.tsx#L49)
- [apps/mobile/app/account.tsx:81](../../../apps/mobile/app/account.tsx#L81)
- [apps/mobile/app/hero/business.tsx:27](../../../apps/mobile/app/hero/business.tsx#L27)
- [apps/mobile/app/onboarding/complete-profile.tsx:55](../../../apps/mobile/app/onboarding/complete-profile.tsx#L55)
- [apps/mobile/src/features/analytics/data.ts:6](../../../apps/mobile/src/features/analytics/data.ts#L6)
- [apps/mobile/src/features/calls/CallScreen.tsx:147](../../../apps/mobile/src/features/calls/CallScreen.tsx#L147)
- [apps/mobile/src/features/chat/attachments.ts:45](../../../apps/mobile/src/features/chat/attachments.ts#L45)
- [apps/mobile/src/features/chat/data.ts:19](../../../apps/mobile/src/features/chat/data.ts#L19)
- [apps/mobile/src/features/connections/chat.ts:40](../../../apps/mobile/src/features/connections/chat.ts#L40)
- [apps/mobile/src/features/connections/data.ts:18](../../../apps/mobile/src/features/connections/data.ts#L18)
- [apps/mobile/src/features/customer/live.tsx:69](../../../apps/mobile/src/features/customer/live.tsx#L69)
- [apps/mobile/src/features/hero/live.ts:53](../../../apps/mobile/src/features/hero/live.ts#L53)
- [apps/mobile/src/features/profile/photoStorage.ts:15](../../../apps/mobile/src/features/profile/photoStorage.ts#L15)
- [apps/mobile/src/lib/auth.ts:184](../../../apps/mobile/src/lib/auth.ts#L184)
- [apps/mobile/src/lib/taskService.ts:11](../../../apps/mobile/src/lib/taskService.ts#L11)

Representative application query (variables belong to the feature shown in the source link):

```ts
client.auth.getUser(bearer)
```

## OP-096 — Supabase Auth signInWithPassword

**POST `/auth/v1/token?grant_type=password`**

**Access:** Project client configuration and Auth/provider policy; no existing user session is assumed.

### Inputs and behavior

Email and password from the intended app audience; never log or commit them.

### Result and recovery

SDK user/session result or authentication error. Successful identity does not grant admin membership.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../authentication.md)

### Source evidence

- [apps/admin/components/admin-dashboard.tsx:110](../../../apps/admin/components/admin-dashboard.tsx#L110)
- [apps/mobile/src/lib/auth.ts:255](../../../apps/mobile/src/lib/auth.ts#L255)

Representative application query (variables belong to the feature shown in the source link):

```ts
getSupabase().auth.signInWithPassword({ email: normalizeEmail(email), password })
```

## OP-097 — Supabase Auth signUp

**POST `/auth/v1/signup`**

**Access:** Project client configuration and Auth/provider policy; no existing user session is assumed.

### Inputs and behavior

Email, password, and implemented signup metadata/redirect options. Metadata cannot grant administrative membership.

### Result and recovery

SDK user and possibly session according to project confirmation settings; do not assume a usable session is always returned.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../authentication.md)

### Source evidence

- [apps/mobile/src/lib/auth.ts:249](../../../apps/mobile/src/lib/auth.ts#L249)

Representative application query (variables belong to the feature shown in the source link):

```ts
client.auth.signUp({ email, password: input.password,
          options: { data: { full_name: name, phone, role: appRole } } })
```

## OP-098 — Supabase Auth signOut

**POST `/auth/v1/logout`**

**Access:** Use the current SDK session or exact verification exchange permitted by the caller; never use service credentials in a client.

### Inputs and behavior

Current session and SDK scope option. Local/global scope semantics differ.

### Result and recovery

SDK error/result and local session cleanup; verify navigation/cache cleanup for the app audience.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../authentication.md)

### Source evidence

- [apps/admin/components/admin-dashboard.tsx:137](../../../apps/admin/components/admin-dashboard.tsx#L137)
- [apps/admin/components/admin-dashboard.tsx:148](../../../apps/admin/components/admin-dashboard.tsx#L148)
- [apps/mobile/src/features/firebase/social.web.ts:52](../../../apps/mobile/src/features/firebase/social.web.ts#L52)
- [apps/mobile/src/lib/auth.ts:191](../../../apps/mobile/src/lib/auth.ts#L191)
- [apps/mobile/src/lib/auth.ts:220](../../../apps/mobile/src/lib/auth.ts#L220)
- [apps/mobile/src/lib/auth.ts:221](../../../apps/mobile/src/lib/auth.ts#L221)
- [apps/mobile/src/lib/auth.ts:229](../../../apps/mobile/src/lib/auth.ts#L229)
- [apps/mobile/src/lib/auth.ts:266](../../../apps/mobile/src/lib/auth.ts#L266)

Representative application query (variables belong to the feature shown in the source link):

```ts
getSupabase().auth.signOut()
```

## OP-099 — Supabase Auth resetPasswordForEmail

**POST `/auth/v1/recover`**

**Access:** Project client configuration and Auth/provider policy; no existing user session is assumed.

### Inputs and behavior

Email and approved redirectTo. Redirect allowlists and mail delivery are environment requirements.

### Result and recovery

SDK error/result; transport acceptance does not prove inbox delivery.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../authentication.md)

### Source evidence

- [apps/admin/components/admin-dashboard.tsx:120](../../../apps/admin/components/admin-dashboard.tsx#L120)
- [apps/mobile/src/lib/auth.ts:75](../../../apps/mobile/src/lib/auth.ts#L75)

Representative application query (variables belong to the feature shown in the source link):

```ts
getSupabase().auth.resetPasswordForEmail(normalizeEmail(email), { redirectTo })
```

## OP-100 — Supabase Auth updateUser

**PUT `/auth/v1/user`**

**Access:** Use the current SDK session or exact verification exchange permitted by the caller; never use service credentials in a client.

### Inputs and behavior

Permitted user attributes, e.g. password in the implemented recovery flow. Requires the appropriate authenticated/recovery session.

### Result and recovery

Updated Auth user or error. This is not a general profile-role update API.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../authentication.md)

### Source evidence

- [apps/admin/components/admin-dashboard.tsx:134](../../../apps/admin/components/admin-dashboard.tsx#L134)
- [apps/mobile/src/lib/auth.ts:217](../../../apps/mobile/src/lib/auth.ts#L217)

Representative application query (variables belong to the feature shown in the source link):

```ts
getSupabase().auth.updateUser({ password: newPassword })
```

## OP-101 — Supabase Auth verifyOtp

**POST `/auth/v1/verify`**

**Access:** Use the current SDK session or exact verification exchange permitted by the caller; never use service credentials in a client.

### Inputs and behavior

The token_hash and type used by the trusted Firebase-to-Supabase session exchange in the observed call site.

### Result and recovery

SDK session/user result. This is not the six-digit task-completion RPC and does not implement a new public SMS endpoint.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../authentication.md)

### Source evidence

- [apps/admin/app/api/firebase/session/route.ts:105](../../../apps/admin/app/api/firebase/session/route.ts#L105)

Representative application query (variables belong to the feature shown in the source link):

```ts
client.auth.verifyOtp({ token_hash: link.data.properties.hashed_token, type: 'magiclink' })
```

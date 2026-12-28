# Recover missing chat history or media

## Classify the failure

Distinguish a missing message record, denied conversation access, expired signed URL, missing object, upload failure and playback failure. A generic empty chat screen can hide very different causes; a successful upload does not establish a saved message.

## Check the authorized relationship

1. Identify whether this is task chat or a direct connection. These have different access rules.
2. Confirm the current account and partner/task identifiers. Clear stale account-scoped caches after sign-out/account switching.
3. For direct chat, inspect request/acceptance/block state. For task chat, inspect current participation and communication access.
4. Reload persisted history after reconnect rather than relying solely on Realtime events.
5. Trace the client message identifier when a send result was ambiguous. An edited body with the same identifier can legitimately conflict.

## Check attachment stages

Locate metadata through the authorized message/task query. Check bucket, object path, media kind/MIME and ownership. If the signed URL expired, request fresh access through the permitted Storage operation. Do not turn a private bucket public to repair a denied image.

For upload/metadata partial failure, inspect both results before retrying or cleaning up. Existing-object size/MIME checks in the current send path are feature-specific idempotency recovery, not a universal authorization bypass. Playback failure also requires checking platform format/codec support and permissions.

## Calling is separate

If chat works but a call fails, inspect signaling, permissions, lifecycle and network path independently. Task and direct-connection call records differ. Direct WebRTC has no TURN fallback in the current product, so restrictive networks can prevent media even when the call rings.

Related: [communication module](../modules/communication.md), [response recovery](../api/errors-and-retries.md), [managed-service APIs](../api/supabase-surfaces.md).

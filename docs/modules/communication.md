# Chat, media, and calling module

Task chat and direct connections represent different authorization relationships. An assigned task conversation is scoped to task access rules. Direct conversation begins with a connection request and acceptance; blocking must be respected by reads, writes, media access, and call signaling.

Implementation entry points include `features/chat`, `features/connections`, and `features/calls` under `apps/mobile/src`. Persisted messages and attachment metadata support history; Realtime events should prompt updates without becoming the sole durable record. Reload history after reconnect and show failed sends distinctly from delivered messages.

Voice recordings, selected audio, images, and videos require MIME/size validation, Storage ownership checks, and authorized signed access. Upload completion alone does not establish that the message metadata was saved or that the recipient received it.

Calling has a separate screen and signaling lifecycle. Direct WebRTC uses STUN without TURN; restrictive networks can prevent media connection even when signaling succeeds. In-app ringing/listeners do not establish background operating-system calling or guaranteed closed-app delivery. Test permission denial, rejection, cancellation, timeout, hangup, and participant disconnect. Do not describe Firebase, gRPC, or a relay as the active transport unless the implementation has actually changed.

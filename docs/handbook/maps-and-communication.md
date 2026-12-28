# Maps, tracking, chat, and calls

## Maps and address selection

The current mobile feature entry named `MapplsMap` renders Google Maps on web. Native renders the hosted `/map-host` page through a WebView, using separate customer/TaskHero host selection. Legacy Mappls/Mapbox modules remain in the repository; their presence does not identify the active renderer.

Browser rendering reads `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY` or `EXPO_PUBLIC_GOOGLE_MAPS_WEB_API_KEY`. Address autocomplete and place resolution call the admin `/api/places` endpoint, which uses the separate server-only `GOOGLE_MAPS_SERVER_API_KEY`. Map rendering and address lookup can therefore fail independently. Verify API access, key restrictions, permitted origins, and hosted-page reachability for each environment; never embed server credentials in public Expo variables.

Select a suggestion and resolve it to valid coordinates before submitting. A label alone is not a verified stop. Native reverse address lookup is not implemented by the shared Google address helper; verify the pin and stored address explicitly.

Optional route estimates use the open-service helper with `EXPO_PUBLIC_ROUTING_URL`. There is no default route endpoint in that helper. Missing configuration or an upstream failure can yield no route. Public services offer no availability guarantee; estimates are not live-traffic promises. Nearby distance calculations are straight-line approximations, not driving distance or an arrival commitment.

## Foreground location

The TaskHero explicitly starts task-linked location sharing with permission. Sharing runs while the task screen remains open and stops on leaving/stopping it. Customer tracking can only show data actually received; do not infer current position or background tracking from a previously saved pin. Check timestamps and refresh if progress appears stale.

## Task chat versus direct connections

Task conversation access is scoped to task parties and the current access rules. Direct connections are a separate workflow: the customer requests a connection, the TaskHero accepts or declines, and accepted participants can chat/call. Blocking prevents continued access according to connection policies. Chat attachments use Storage and signed access; reconnecting clients must reload persisted messages rather than assume every Realtime event arrived.

## Direct WebRTC limits

Calls use Supabase-backed signaling and direct WebRTC with STUN; TURN relays are deliberately absent. HTTPS, microphone/camera permissions, compatible browser/WebView behavior, and a working direct network path are required. Restrictive NATs, firewalls, or mobile networks may prevent calls. Try another network or continue through chat/support when a direct connection fails.

In-app notifications and foreground call listeners do not establish reliable background push, operating-system incoming-call integration, or guaranteed delivery while an app is closed. Validate native builds and permissions on real devices before promising calling availability.

## Source reference

See `apps/mobile/src/features/maps/{provider,googleAddress,openServices}.ts`, platform `MapplsMap` files, `features/hero/screens/LiveTasks.tsx`, `features/connections`, and `features/calls/directRtc.ts`.

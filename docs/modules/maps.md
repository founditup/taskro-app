# Maps and address selection module

Current app map rendering uses Google Maps through feature components whose historical names may still contain Mappls. Native presentation hosts the configured web map through a WebView. `packages/maps` also contains shared map utilities and legacy provider presentation; do not infer the active provider from a filename alone.

Address search uses `apps/mobile/src/features/maps/googleAddress.ts`, which calls the admin `/api/places` endpoint. Autocomplete results and resolved place details are separate: select a suggestion, resolve it, validate its coordinates, and then persist the stop. Typed text alone must not be accepted as a verified map location.

Browser map credentials and server lookup credentials have different restrictions and exposure. A rendered map does not prove autocomplete works, and successful autocomplete does not prove native hosted-page access. Diagnose each layer independently using [Google setup](../../apps/mobile/src/features/maps/GOOGLE_SETUP.md).

TaskHero foreground sharing requires user permission and an open task screen. Last stored coordinates are not proof of a current or background location. Nearby calculations are straight-line approximations; optional route estimates require their own configured service and do not promise live traffic or arrival times. Preserve stop order across customer, worker, and admin presentation.

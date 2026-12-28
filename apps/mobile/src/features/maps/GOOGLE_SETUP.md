# Google Maps in Taskro

Get Help and TaskHero use the Google Maps JavaScript API. Expo web loads it in the screen. Android and iOS open the same renderer in a WebView. Each native app loads its own first-party HTTPS `/map-host` route and exchanges marker positions with that page. The hosted page must be deployed before distributing the apps.

Set `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY` for both Expo web projects and `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` for the admin build. These are browser-visible settings. Configure website restrictions for the deployed customer origins, TaskHero origin and admin origin in the Google Cloud project that owns the key.

A booking pin stores latitude and longitude. The coordinate remains usable without a Google street-address lookup or driving-time estimate. A shared Google Maps link can also accompany a stop. Check the customer booking, worker task details and admin task details with the same saved stop after changing the provider configuration.

The Android package names are `com.taskro.mobile` and `com.taskro.taskhero`. The WebView uses the hosted site's browser key. Publishing a new web map changes the renderer used by installed apps on their next load.

## Address search activation

The Google-only address changes are deployed to both customer web aliases, TaskHero web, and admin. Live probes with the supplied browser key returned `REQUEST_DENIED` for Geocoding (API disabled), `REQUEST_DENIED` for legacy Places (API disabled), and `PERMISSION_DENIED` for Places API (New). No dedicated server key was configured during verification.

1. In the Google Cloud project owning the key, enable billing, Maps JavaScript API, Places API (New), and Geocoding API.
2. Restrict the browser key to the deployed HTTPS customer, TaskHero and admin origins and the required APIs. Set `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY` in both Expo projects and `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` in admin.
3. Create a separate server key for Geocoding API. Apply appropriate server/IP restrictions for the hosting infrastructure. Set `GOOGLE_MAPS_SERVER_API_KEY` in admin's server environment. Keep it out of public environment variables, client bundles and WebViews.
4. Verify Google suggestions and coordinates for Gandhinagar and Saravanampatti, along with reverse geocoding and explicit authorization failures. After changing environment values, redeploy admin and both web apps together. Native address suggestions call admin's `/api/places`. Rebuild APKs for the changed native picker code.

Pin selection works independently of Places authorization when Maps JavaScript API itself is authorized. Enter a place label, tap or drag a pin, and confirm. The current LocationField has no pasted-Google-link input. Existing saved Google link metadata remains supported, and external Google Maps directions remain available. Do not describe the current picker as a working pasted-link selection flow.

The active address entry points no longer call Photon. The legacy `searchOpenPlaces` implementation remains in `openServices.ts` without an active production caller. Optional driving-route estimates still use the configured OSRM-compatible `EXPO_PUBLIC_ROUTING_URL`; without that setting they return no estimate. Photon is an address geocoder and does not provide this routing fallback.

## Verification commands

```sh
node --test apps/mobile/src/features/maps/google.test.cjs apps/mobile/src/features/maps/googleLocationField.test.cjs
node --test apps/admin/tests/google-places.test.cjs
npm run typecheck -w @taskro/mobile
npm run typecheck -w @taskro/taskhero
npx tsc --noEmit -p apps/admin/tsconfig.json
```

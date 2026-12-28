# @taskro/maps

Browser-only React map, with MapLibre GL JS pinned to **5.24.0**. React 18/19 peer; no keys, geocoding, remote scripts, or native integration. Source exports are intended for bundlers (add `@taskro/maps` to Next.js `transpilePackages`). Importing the component during SSR does not construct a map or load MapLibre; loading starts in an effect.

The approved default style is `https://tiles.openfreemap.org/styles/liberty`. `styleUrl` overrides it with any compatible style URL. Rendering makes network requests to the chosen style's tile, sprite and glyph services. No app integration is performed by this package.

After the parent's workspace `npm install`, import global CSS **once**, in the root layout/global entry:

```tsx
import '@taskro/maps/styles.css';
```

This includes MapLibre's required CSS plus marker focus styles. If the parent already imports `maplibre-gl/dist/maplibre-gl.css`, that is sufficient for map layout and the inline green numbered markers; the package CSS additionally provides explicit marker focus styling. Avoid duplicate CSS imports. No CDN script or separate worker setup is normally required for the v5 bundled npm build. A strict CSP must allow the selected style's resources and the bundled blob worker; consult MapLibre's CSP build guidance if blob workers are forbidden.

```tsx
'use client';
import { BrowserMap, type MapPick, type MapPoint } from '@taskro/maps';

const points: MapPoint[] = [
  { id: 'pickup', lng: 76.9558, lat: 11.0168, label: 'Pickup' },
];
export function LocationPicker() {
  function onPick({ lat, lng }: MapPick) {
    // Store the final coordinates in parent state and update points as needed.
    console.log({ lat, lng });
  }
  return <BrowserMap
    styleUrl="https://tiles.openfreemap.org/styles/liberty"
    points={points}
    height={360}
    interactive
    onPick={onPick}
  />;
}
```

Props:

- `styleUrl?: string`: approved OpenFreeMap default; changing it recreates the map intentionally. An empty value shows the retry UI.
- `points?: readonly MapPoint[]`: `{ id: string, lng: number, lat: number, label?: string }`. Unique stable IDs preserve marker instances; first valid occurrence wins for duplicate IDs. Labels are plain accessible text, never HTML.
- `route?: readonly MapCoordinate[]`: actual `[lng, lat]` geometry only. Absent/empty or fewer than two coordinates draws nothing. Any invalid coordinate suppresses the whole route to avoid misleading connecting segments. No points-to-route inference.
- `height?: number | string`: default `320`, minimum rendered height `160`. Parent must provide a nonzero width.
- `interactive?: boolean`: default `false` for previews. Enables map gestures. Numbered marker clicks and marker dragging additionally require `onPick`; navigation without `onPick` keeps saved pins fixed. Previews still fit the supplied coordinates.
- `onPick?: (coordinate: { lat: number; lng: number }) => void`: emits only on a map/marker click or `dragend`, never during drag. Uses the final event coordinates at full precision, with longitude normalized for world copies. No rounding, reverse geocoding, snapping, synthetic GPS fix, or inferred ID. It represents a user-picked location, not a device GPS reading. Parent owns persisted coordinates; moving a marker does not mutate `points`.
- `className?: string`, `ariaLabel?: string` (default `Location map`).

Coordinates must be finite, longitude within ±180, latitude within ±90. Invalid points are ignored; `(0,0)` is valid. Empty valid input centers on Coimbatore `[76.9558, 11.0168]`, zoom 12. Input changes fit all valid geometry with 48px padding and maximum zoom 15. Equivalent arrays and callback changes do not reset the camera. Unrelated route/interaction changes do not reset a dragged pin; changed point coordinates are authoritative. Fit bounds uses standard longitude bounds, so routes crossing the antimeridian may fit broadly.

Style-provided attribution remains visible via MapLibre's expanded attribution control (including OpenFreeMap/OpenMapTiles/OpenStreetMap as supplied by the style); the component adds no branding overlay. Preserve the required CSS and do not hide attribution in parent styles.

The component observes container resizing, cancels late async setup, and removes markers, observers, timers and map resources on cleanup. Load failures and renderer/resource errors expose a retry button; a 25-second load timeout handles stalled initialization. Retry rebuilds the map. Some tile errors are transient; the underlying map may remain usable while the retry notice is shown.

Validation: `npm run typecheck -w @taskro/maps` and `npm test -w @taskro/maps`. Tests mount the real React component in jsdom against a mocked MapLibre boundary; they cover lifecycle and contract behavior, not real WebGL rendering or external provider uptime. Verify provider loading, browser CSP, attribution and touch interaction in the parent's browser smoke test.

MapLibre references: [v5 → v6 migration](https://maplibre.org/maplibre-gl-js/docs/guides/v5-to-v6-migration-guide/) and [CSS / installation](https://maplibre.org/maplibre-gl-js/docs/). This package deliberately stays on the v5.24.0 classic bundled worker build.

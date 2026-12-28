import { useEffect, useId, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, radius } from "../customer/theme";
import { COIMBATORE, MAPPLS_KEY, isValidCoordinates } from "./mappls";
import type { MapplsMapProps } from "./types";

declare global {
  interface Window { mappls?: any; __taskroMappls?: Promise<void>; }
}

// A failed shared attempt stays rejected until an explicit retry. Multiple maps
// mounted on one screen must not repeatedly request a quota-rejected SDK.
export function loadMappls(): Promise<void> {
  if (window.mappls?.Map) return Promise.resolve();
  if (window.__taskroMappls) return window.__taskroMappls;
  window.__taskroMappls = new Promise((resolve, reject) => {
    let settled = false;
    const script = document.createElement("script");
    const finish = (error?: Error) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeout);
      script.onload = null;
      script.onerror = null;
      if (error) { script.remove(); reject(error); } else resolve();
    };
    document.querySelector<HTMLScriptElement>('script[data-taskro-mappls="true"]')?.remove();
    script.dataset.taskroMappls = "true";
    // Current static-key authentication (August 2025 onward).
    script.src = `https://sdk.mappls.com/map/sdk/web?v=3.0&access_token=${encodeURIComponent(MAPPLS_KEY)}`;
    script.async = true;
    script.onload = () => window.mappls?.Map ? finish() : finish(new Error("Mappls SDK did not initialize."));
    // Cross-origin script errors do not expose the HTTP response body.
    script.onerror = () => finish(new Error("Mappls SDK request failed. Access may be rejected or the daily quota exhausted (DAILY_LIMIT_EXHAUSTED)."));
    const timeout = window.setTimeout(() => finish(new Error("Mappls SDK timed out. Check your connection and retry.")), 15000);
    document.head.appendChild(script);
  });
  return window.__taskroMappls;
}

const EMPTY_ROUTE: [number, number][] = [];

export function MapplsMap({ points, route = EMPTY_ROUTE, height = 260, interactive = true, showTraffic = false, onPick }: MapplsMapProps) {
  const id = `taskro-map-${useId().replaceAll(":", "")}`;
  const mapRef = useRef<any>(null);
  const latest = useRef({ points, onPick, interactive });
  useEffect(() => { latest.current = { points, onPick, interactive }; }, [points, onPick, interactive]);
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<"loading" | "ready" | "missing" | "error">(MAPPLS_KEY ? "loading" : "missing");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!MAPPLS_KEY) return;
    let active = true;
    let map: any;
    let failed = false;
    void Promise.resolve().then(() => { if (active) { setStatus("loading"); setError(""); } });
    const fail = (message: string) => { failed = true; if (active) { setError(message); setStatus("error"); } };
    const timeout = window.setTimeout(() => fail("Mappls map timed out. Access or quota may be unavailable. Retry after service is restored."), 20000);
    loadMappls().then(() => {
      if (!active || failed) return;
      const center = latest.current.points.find(point => isValidCoordinates(point.latitude, point.longitude)) ?? COIMBATORE;
      map = new window.mappls.Map(id, {
        center: { lat: center.latitude, lng: center.longitude }, zoom: 13,
        traffic: showTraffic, zoomControl: interactive, draggable: interactive,
      });
      mapRef.current = map;
      map.on("load", () => { if (active && !failed) { window.clearTimeout(timeout); setStatus("ready"); } });
      map.on("error", () => { window.clearTimeout(timeout); fail("Mappls could not load map data. Access may be rejected or the daily quota exhausted. Retry after service is restored."); });
      map.on("click", (event: { lngLat?: { lat?: number; lng?: number } }) => {
        const { lat, lng } = event.lngLat ?? {};
        if (latest.current.interactive && isValidCoordinates(lat, lng)) latest.current.onPick?.(lat!, lng!);
      });
    }).catch(reason => { window.clearTimeout(timeout); fail(reason instanceof Error ? reason.message : "Mappls SDK request failed. Check access and quota before retrying."); });
    return () => {
      active = false;
      window.clearTimeout(timeout);
      if (mapRef.current === map) mapRef.current = null;
      try { map?.remove?.(); } catch { /* SDK may already have torn down the map. */ }
    };
  }, [id, attempt, interactive, showTraffic]);

  useEffect(() => {
    const map = mapRef.current;
    if (status !== "ready" || !map) return;
    const layers: any[] = [];
    let active = true;
    try {
      const validPoints = points.filter(point => point.id !== "coimbatore-center" && isValidCoordinates(point.latitude, point.longitude));
      validPoints.forEach(point => {
        const marker = new window.mappls.Marker({
          map, position: { lat: point.latitude, lng: point.longitude }, title: point.label,
          fitbounds: validPoints.length > 1, draggable: interactive && Boolean(onPick),
        });
        layers.push(marker);
        if (interactive && onPick) marker.addListener("dragend", () => {
          const position = marker.getPosition();
          const lat = typeof position.lat === "function" ? position.lat() : position.lat;
          const lng = typeof position.lng === "function" ? position.lng() : position.lng;
          if (isValidCoordinates(lat, lng)) latest.current.onPick?.(lat, lng);
        });
      });
      if (validPoints.length === 1) map.panTo?.({ lat: validPoints[0]!.latitude, lng: validPoints[0]!.longitude });
      if (route.length > 1) layers.push(new window.mappls.addGeoJson({
        map, fitbounds: true, cType: 1,
        data: { type: "Feature", properties: { stroke: "#159447", "stroke-width": 6, "stroke-opacity": 0.9 }, geometry: { type: "LineString", coordinates: route } },
      }));
    } catch {
      void Promise.resolve().then(() => { if (active) { setError("Mappls could not display pins or the route. Retry after checking service access."); setStatus("error"); } });
    }
    return () => {
      active = false;
      // Map destruction owns its layers. Avoid calling into an unloaded SDK or
      // removing layers from a map already destroyed by the initialization effect.
      if (mapRef.current !== map) return;
      layers.forEach(layer => {
        try { window.mappls?.remove?.({ map, layer }); }
        catch { /* Continue cleaning other layers if the SDK rejected one. */ }
      });
    };
  }, [points, route, status, interactive, onPick]);

  return <View style={[styles.shell, { height }]}>
    <View nativeID={id} style={[StyleSheet.absoluteFill, { width: "100%", height: "100%" }]} />
    {status !== "ready" ? <View style={styles.fallback}>
      <Text style={styles.fallbackTitle}>{status === "missing" ? "Mappls key not configured" : status === "error" ? "Mappls unavailable" : "Loading Mappls…"}</Text>
      <Text accessibilityRole={status === "error" ? "alert" : undefined} style={styles.fallbackCopy}>{error || (status === "missing" ? "Configure Mappls access to display the map." : "Connecting to Mappls…")}</Text>
      {status === "error" ? <Pressable accessibilityRole="button" accessibilityLabel="Retry Mappls map" onPress={() => {
        // Reset only a completed failed SDK request; map-data failures reuse the SDK.
        if (!window.mappls?.Map) delete window.__taskroMappls;
        setStatus("loading"); setAttempt(value => value + 1);
      }}><Text style={styles.retry}>Retry Mappls</Text></Pressable> : null}
      {status === "error" ? <Text style={styles.fallbackCopy}>GPS and selected coordinates remain available. Confirm a GPS position or try the map again after Mappls access is restored.</Text> : null}
    </View> : null}
    {status === "ready" ? <View pointerEvents="none" style={styles.badge}><Text style={styles.badgeText}>MAPPLS · INDIA</Text></View> : null}
  </View>;
}

const styles = StyleSheet.create({
  shell: { overflow: "hidden", borderRadius: radius.lg, backgroundColor: "#E8EFE9", borderWidth: 1, borderColor: colors.line, position: "relative" },
  fallback: { position: "absolute", inset: 0, alignItems: "center", justifyContent: "center", backgroundColor: "#EDF3EF", padding: 16 },
  fallbackTitle: { fontSize: 15, fontWeight: "800", color: colors.ink },
  fallbackCopy: { fontSize: 11, color: colors.muted, marginTop: 5, textAlign: "center" },
  retry: { padding: 10, color: colors.green, fontWeight: "700" },
  badge: { position: "absolute", right: 10, bottom: 10, backgroundColor: "rgba(255,255,255,.94)", borderRadius: 99, paddingHorizontal: 9, paddingVertical: 6 },
  badgeText: { fontSize: 9, fontWeight: "800", letterSpacing: .7, color: colors.green },
});

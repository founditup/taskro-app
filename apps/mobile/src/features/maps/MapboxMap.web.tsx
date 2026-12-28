import { useEffect, useId, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { colors, radius } from "../customer/theme";
import { MAPBOX_TOKEN } from "./mapbox";
import type { MapplsMapProps } from "./types";

declare global { interface Window { mapboxgl?: any; __taskroMapbox?: Promise<void> } }

function loadSdk(): Promise<void> {
  if (window.mapboxgl) return Promise.resolve();
  if (window.__taskroMapbox) return window.__taskroMapbox;
  window.__taskroMapbox = new Promise((resolve, reject) => {
    if (!document.querySelector('link[data-taskro-mapbox]')) {
      const css = document.createElement("link"); css.rel = "stylesheet"; css.dataset.taskroMapbox = "true";
      css.href = "https://api.mapbox.com/mapbox-gl-js/v3.32.0/mapbox-gl.css";
      document.head.appendChild(css);
    }
    const script = document.createElement("script"); script.src = "https://api.mapbox.com/mapbox-gl-js/v3.32.0/mapbox-gl.js";
    script.onload = () => window.mapboxgl ? resolve() : reject(new Error("Map SDK failed to initialize"));
    script.onerror = () => reject(new Error("Map SDK failed to load"));
    document.head.appendChild(script);
  });
  return window.__taskroMapbox;
}

const EMPTY_ROUTE: [number, number][] = [];
export function MapboxMap({ points, route = EMPTY_ROUTE, height = 260, interactive = true, onPick }: MapplsMapProps) {
  const id = `taskro-mapbox-${useId().replaceAll(":", "")}`;
  const mapRef = useRef<any>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!MAPBOX_TOKEN || points.length === 0) return;
    let active = true; let map: any;
    loadSdk().then(() => {
      if (!active) return;
      const gl = window.mapboxgl;
      gl.accessToken = MAPBOX_TOKEN;
      map = new gl.Map({ container: id, style: "mapbox://styles/mapbox/streets-v12", center: [points[0]!.longitude, points[0]!.latitude], zoom: points.length > 1 ? 11 : 15, interactive: interactive || !!onPick });
      mapRef.current = map;
      map.on("error", (event: any) => { if (active) setError(event.error?.message ?? "Map unavailable"); });
      map.on("load", () => {
        if (!active) return;
        points.filter(point => point.id !== "coimbatore-center").forEach(point => new gl.Marker({ color: point.kind === "hero" ? "#111827" : "#159447" }).setLngLat([point.longitude, point.latitude]).addTo(map));
        if (route.length > 1) {
          map.addSource("route", { type: "geojson", data: { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: route } } });
          map.addLayer({ id: "route", type: "line", source: "route", paint: { "line-color": "#159447", "line-width": 5 } });
        }
        if (points.length > 1) {
          const bounds = new gl.LngLatBounds(); points.forEach(point => bounds.extend([point.longitude, point.latitude]));
          map.fitBounds(bounds, { padding: 48, maxZoom: 15 });
        }
      });
      if (onPick) map.on("click", (event: any) => onPick(event.lngLat.lat, event.lngLat.lng));
    }).catch(cause => { if (active) setError(cause instanceof Error ? cause.message : "Map unavailable"); });
    return () => { active = false; map?.remove(); mapRef.current = null; };
  }, [points, route, id, interactive, onPick]);
  return <View style={[styles.shell, { height }]}><View nativeID={id} style={StyleSheet.absoluteFill} />{error || !MAPBOX_TOKEN ? <View style={styles.fallback}><Text style={styles.title}>{error || "Mapbox access token required"}</Text></View> : null}<View style={styles.badge}><Text style={styles.badgeText}>MAPBOX · INDIA</Text></View></View>;
}

const styles = StyleSheet.create({ shell: { overflow: "hidden", borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, backgroundColor: "#E8EFE9" }, fallback: { position: "absolute", inset: 0, alignItems: "center", justifyContent: "center", backgroundColor: "#EDF3EF", padding: 24 }, title: { color: colors.ink, fontWeight: "700", textAlign: "center" }, badge: { position: "absolute", right: 10, bottom: 10, backgroundColor: "#fff", borderRadius: 20, paddingHorizontal: 10, paddingVertical: 6 }, badgeText: { color: colors.green, fontSize: 9, fontWeight: "800" } });

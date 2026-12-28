import { useEffect, useId, useMemo, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { colors, radius } from "../customer/theme";
import { isValidCoordinates, loadGoogleMaps, onGoogleMapsAuthFailure } from "./google";
import type { MapplsMapProps } from "./types";

const EMPTY_ROUTE: [number, number][] = [];

export function GoogleMap({ points, route = EMPTY_ROUTE, height = 260, interactive = true, showTraffic = false, onPick }: MapplsMapProps) {
  const id = `taskro-google-${useId().replaceAll(":", "")}`;
  const mapRef = useRef<any>(null);
  const pickRef = useRef(onPick);
  useEffect(() => { pickRef.current = onPick; }, [onPick]);
  const initialPoint = useRef(points.find(point => isValidCoordinates(point.latitude, point.longitude)));
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const lastPosition = useRef("");
  const validPoints = useMemo(() => points.filter(point => isValidCoordinates(point.latitude, point.longitude)), [points]);
  const picking = interactive && Boolean(onPick);

  // Create the map once. Moving a pin must not reset the camera or zoom.
  useEffect(() => {
    let active = true;
    const unsubscribe = onGoogleMapsAuthFailure(() => { if (active) setError("Google Maps authorization failed. Check API access and browser key restrictions."); });
    loadGoogleMaps().then(async () => {
      const maps = window.google.maps;
      await maps.importLibrary("marker");
      if (!active) return;
      const element = document.getElementById(id);
      if (!element) return;
      const point = initialPoint.current;
      mapRef.current = new maps.Map(element, {
        center: point ? { lat: point.latitude, lng: point.longitude } : { lat: 11.0168, lng: 76.9558 }, zoom: 14,
      });
      setReady(true);
    }).catch(() => { if (active) setError("Google Maps is unavailable. Check your connection and map API configuration."); });
    return () => {
      active = false;
      unsubscribe();
      if (mapRef.current) window.google?.maps?.event.clearInstanceListeners(mapRef.current);
      mapRef.current = null;
    };
  }, [id]);

  useEffect(() => {
    if (!ready || !mapRef.current || error) return;
    const maps = window.google.maps;
    const map = mapRef.current;
    const overlays: any[] = [];
    const listeners: any[] = [];
    map.setOptions({ gestureHandling: interactive ? "auto" : "none", disableDefaultUI: !interactive, clickableIcons: !picking && interactive });
    if (picking) listeners.push(map.addListener("click", (event: any) => {
      const latitude = event.latLng?.lat();
      const longitude = event.latLng?.lng();
      if (isValidCoordinates(latitude, longitude)) pickRef.current?.(latitude, longitude);
    }));
    validPoints.filter(point => point.id !== "coimbatore-center").forEach((point, index) => {
      // Legacy Marker remains supported and doesn't require an additional map ID.
      const marker = new maps.Marker({ map, position: { lat: point.latitude, lng: point.longitude }, title: point.label, label: validPoints.length > 1 ? String(index + 1) : undefined, draggable: picking });
      overlays.push(marker);
      if (picking) listeners.push(marker.addListener("dragend", (event: any) => {
        const position = event.latLng ?? marker.getPosition();
        const latitude = position?.lat();
        const longitude = position?.lng();
        if (isValidCoordinates(latitude, longitude)) pickRef.current?.(latitude, longitude);
      }));
    });
    const positionKey = validPoints.map(point => `${point.latitude},${point.longitude}`).join(";");
    if (positionKey !== lastPosition.current) {
      lastPosition.current = positionKey;
      if (validPoints.length > 1) {
        const bounds = new maps.LatLngBounds();
        validPoints.forEach(point => bounds.extend({ lat: point.latitude, lng: point.longitude }));
        map.fitBounds(bounds, 48);
      } else if (validPoints[0]) map.panTo({ lat: validPoints[0].latitude, lng: validPoints[0].longitude });
    }
    const path = route.filter(([lng, lat]) => isValidCoordinates(lat, lng)).map(([lng, lat]) => ({ lat, lng }));
    if (path.length > 1) overlays.push(new maps.Polyline({ map, path, strokeColor: "#159447", strokeWeight: 6, strokeOpacity: 0.9 }));
    if (showTraffic) overlays.push(new maps.TrafficLayer({ map }));
    return () => {
      listeners.forEach(listener => listener.remove());
      overlays.forEach(overlay => { maps.event.clearInstanceListeners(overlay); overlay.setMap(null); });
    };
  }, [ready, error, validPoints, route, interactive, showTraffic, picking]);

  return <View style={[styles.shell, { height }]}><View nativeID={id} style={StyleSheet.absoluteFill} />{error || !ready ? <View style={styles.fallback}><Text accessibilityRole={error ? "alert" : undefined} style={styles.title}>{error || "Loading Google Maps…"}</Text></View> : null}</View>;
}

const styles = StyleSheet.create({
  shell: { overflow: "hidden", borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, backgroundColor: "#E8EFE9" },
  fallback: { position: "absolute", inset: 0, alignItems: "center", justifyContent: "center", backgroundColor: "#EDF3EF", padding: 24 },
  title: { color: colors.ink, fontWeight: "700", textAlign: "center" },
});

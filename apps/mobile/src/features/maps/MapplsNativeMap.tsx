import { useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import type { Feature, LineString } from "geojson";
import { Camera, LineLayer, MapView, PointAnnotation, ShapeSource } from "./mappls-native-bridge";
import { colors, radius } from "../customer/theme";
import { COIMBATORE } from "./mappls";
import type { MapplsMapProps } from "./types";

const EMPTY_ROUTE: [number, number][] = [];

export function MapplsMap({ points, route = EMPTY_ROUTE, height = 260, interactive = true, showTraffic = false, onPick }: MapplsMapProps) {
  const [error, setError] = useState<string>();
  const [loaded, setLoaded] = useState(false);
  const center = points[0] ? [points[0].longitude, points[0].latitude] : [COIMBATORE.longitude, COIMBATORE.latitude];
  const routeShape = useMemo<Feature<LineString> | undefined>(() => route.length > 1 ? ({
    type: "Feature",
    properties: {},
    geometry: { type: "LineString", coordinates: route },
  }) : undefined, [route]);

  return <View style={[styles.shell, { height }]}>
    <MapView
      style={StyleSheet.absoluteFill}
      compassEnabled={interactive}
      rotateEnabled={interactive}
      pitchEnabled={interactive}
      scrollEnabled={interactive}
      zoomEnabled={interactive}
      logoEnabled
      attributionEnabled
      enableTraffic={showTraffic}
      onDidFinishLoadingMap={() => setLoaded(true)}
      onMapError={(mapError) => setError(mapError.message ?? `Map error ${mapError.code}`)}
      onPress={feature => {
        const coordinates = feature.geometry?.type === "Point" ? feature.geometry.coordinates : undefined;
        if (coordinates && Number.isFinite(coordinates[0]) && Number.isFinite(coordinates[1])) onPick?.(coordinates[1]!, coordinates[0]!);
      }}
    >
      <Camera centerCoordinate={center} zoomLevel={points.length > 1 ? 11.5 : 14} animationMode="easeTo" animationDuration={500} />
      {routeShape ? <ShapeSource id="taskro-route" shape={routeShape}>
        <LineLayer id="taskro-route-line" style={{ lineColor: "#159447", lineWidth: 6, lineOpacity: 0.9, lineCap: "round", lineJoin: "round" }} />
      </ShapeSource> : null}
      {points.filter(point => point.id !== "coimbatore-center").map((point, index) => <PointAnnotation key={point.id} id={`taskro-${point.id}`} title={point.label} coordinate={[point.longitude, point.latitude]}>
        <View style={[styles.marker, index === 0 && styles.markerPrimary]}><View style={styles.markerCore} /></View>
      </PointAnnotation>)}
    </MapView>
    {error ? <View style={styles.fallback}><Text style={styles.icon}>⌖</Text><Text style={styles.title}>Native map unavailable</Text><Text style={styles.copy}>{error}</Text></View> : null}
    {loaded && !error && showTraffic ? <View style={styles.traffic}><Text style={styles.trafficText}>TRAFFIC</Text></View> : null}
    {loaded && !error ? <View style={styles.badge}><Text style={styles.badgeText}>MAPPLS · INDIA</Text></View> : null}
  </View>;
}

const styles = StyleSheet.create({
  shell: { overflow: "hidden", borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, backgroundColor: "#E8EFE9" },
  marker: { width: 24, height: 24, borderRadius: 12, backgroundColor: "#111827", borderWidth: 4, borderColor: "#FFFFFF", alignItems: "center", justifyContent: "center", shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.22, shadowRadius: 5, elevation: 5 },
  markerPrimary: { backgroundColor: colors.green },
  markerCore: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#FFFFFF" },
  fallback: { position: "absolute", inset: 0, alignItems: "center", justifyContent: "center", backgroundColor: "#EDF3EF", padding: 24 },
  icon: { fontSize: 34, color: colors.green, fontWeight: "800" },
  title: { fontSize: 15, fontWeight: "800", color: colors.ink, marginTop: 8 },
  copy: { fontSize: 11, color: colors.muted, marginTop: 5, textAlign: "center" },
  badge: { position: "absolute", right: 10, bottom: 10, backgroundColor: "rgba(255,255,255,.94)", borderRadius: 99, paddingHorizontal: 9, paddingVertical: 6 },
  badgeText: { fontSize: 9, fontWeight: "800", letterSpacing: 0.7, color: colors.green },
  traffic: { position: "absolute", left: 10, top: 10, backgroundColor: "rgba(17,24,39,.88)", borderRadius: 99, paddingHorizontal: 10, paddingVertical: 6 },
  trafficText: { color: "#FFFFFF", fontSize: 9, fontWeight: "800", letterSpacing: 0.8 },
});

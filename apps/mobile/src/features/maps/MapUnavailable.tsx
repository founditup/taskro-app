import { StyleSheet, Text, View } from "react-native";
import { colors, radius } from "../customer/theme";
import type { MapplsMapProps } from "./types";

export function MapUnavailable({ height = 260 }: MapplsMapProps) {
  return <View style={[styles.shell, { height }]}><Text style={styles.icon}>⌖</Text><Text style={styles.title}>Map unavailable</Text><Text style={styles.copy}>Mappls needs a configured key and, on native devices, an enabled custom build.</Text></View>;
}

const styles = StyleSheet.create({ shell: { borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, backgroundColor: "#EDF3EF", alignItems: "center", justifyContent: "center", padding: 24 }, icon: { fontSize: 36, color: colors.green }, title: { fontSize: 15, fontWeight: "800", color: colors.ink, marginTop: 6 }, copy: { fontSize: 12, color: colors.muted, textAlign: "center", marginTop: 5 } });

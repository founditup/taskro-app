import type { PropsWithChildren, ReactNode } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import {
  heroColors as c,
  heroFont as f,
  heroRadius as r,
  heroSpace as s,
} from "../theme";

export function Screen({
  children,
  scroll = true,
}: PropsWithChildren<{ scroll?: boolean }>) {
  if (!scroll) return <View style={styles.screen}>{children}</View>;
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  );
}
export function Header({
  title,
  eyebrow,
  onBack,
  action,
}: {
  title: string;
  eyebrow?: string | undefined;
  onBack?: (() => void) | undefined;
  action?: ReactNode | undefined;
}) {
  return (
    <View style={styles.header}>
      {onBack ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Go back" hitSlop={12} onPress={onBack} style={styles.iconButton}>
          <Text style={styles.icon}>‹</Text>
        </Pressable>
      ) : null}
      <View style={styles.headerCopy}>
        {eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
        <Text style={styles.h1}>{title}</Text>
      </View>
      {action ?? <View style={styles.headerSpacer} />}
    </View>
  );
}
export function Card({
  children,
  style,
}: PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) {
  return (
    <View style={[styles.card, style]}>
      {children}
    </View>
  );
}
export function SectionTitle({
  title,
  action,
  onAction,
}: {
  title: string;
  action?: string | undefined;
  onAction?: (() => void) | undefined;
}) {
  return (
    <View style={styles.sectionRow}>
      <Text style={styles.h2}>{title}</Text>
      {action ? (
        <Pressable onPress={onAction}>
          <Text style={styles.link}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
export function Pill({
  label,
  tone = "neutral",
}: {
  label: string;
  tone?: "neutral" | "green" | "amber" | "blue" | "danger";
}) {
  return (
    <View style={[styles.pill, styles[`pill_${tone}`]]}>
      <Text style={[styles.pillText, styles[`pillText_${tone}`]]}>{label}</Text>
    </View>
  );
}
export function Button({
  label,
  onPress,
  variant = "primary",
  disabled = false,
  compact = false,
}: {
  label: string;
  onPress?: (() => void) | undefined;
  variant?: "primary" | "secondary" | "danger" | "ghost" | undefined;
  disabled?: boolean | undefined;
  compact?: boolean | undefined;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        styles[`button_${variant}`],
        compact && styles.buttonCompact,
        pressed && styles.buttonPressed,
        disabled && styles.buttonDim,
      ]}
    >
      <Text style={[styles.buttonLabel, styles[`buttonLabel_${variant}`]]}>
        {label}
      </Text>
    </Pressable>
  );
}
export function Metric({
  label,
  value,
  suffix,
}: {
  label: string;
  value: string;
  suffix?: string;
}) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricValue}>
        {value}
        {suffix ? <Text style={styles.metricSuffix}> {suffix}</Text> : null}
      </Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}
export function InfoRow({
  label,
  value,
  last = false,
}: {
  label: string;
  value: string;
  last?: boolean;
}) {
  return (
    <View style={[styles.infoRow, last && styles.noBorder]}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}
export function StatusDot({ online }: { online: boolean }) {
  return (
    <View
      style={[styles.dot, { backgroundColor: online ? "#39A86B" : c.faint }]}
    />
  );
}
export const money = (value: number) =>
  `${value < 0 ? "−" : ""}₹${Math.abs(value).toLocaleString("en-IN")}`;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: c.canvas },
  content: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 40,
    gap: s.lg,
  },
  header: {
    minHeight: 112,
    backgroundColor: c.primary,
    marginHorizontal: -20,
    marginTop: -20,
    paddingHorizontal: 20,
    paddingTop: 30,
    paddingBottom: 26,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    flexDirection: "row",
    alignItems: "center",
    gap: s.md,
  },
  headerCopy: { flex: 1 },
  headerSpacer: { width: 42 },
  eyebrow: {
    fontFamily: f,
    fontSize: 10,
    fontWeight: "600",
    letterSpacing: 1.1,
    color: c.lime,
    textTransform: "uppercase",
  },
  h1: {
    fontFamily: f,
    fontSize: 32,
    lineHeight: 40,
    fontWeight: "700",
    color: "#FFFFFF",
    letterSpacing: -0.6,
  },
  h2: { fontFamily: f, fontSize: 18, fontWeight: "700", color: c.ink, letterSpacing: -0.35 },
  iconButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: c.surface,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: c.line,
  },
  icon: { fontSize: 30, lineHeight: 32, color: c.ink },
  card: {
    position: "relative",
    overflow: "hidden",
    backgroundColor: c.surface,
    borderRadius: r.lg,
    borderWidth: 1,
    borderColor: c.line,
    padding: 18,
    shadowColor: "#09090B",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0,
    shadowRadius: 10,
    elevation: 0,
  },
  cardHighlight: {
    position: "absolute",
    left: 12,
    right: 12,
    top: 1,
    height: 1,
    backgroundColor: "#FFFFFF",
  },
  sectionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  link: { color: c.primary, fontFamily: f, fontSize: 13, fontWeight: "600" },
  pill: {
    alignSelf: "flex-start",
    borderRadius: r.pill,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  pill_neutral: { backgroundColor: c.canvas },
  pill_green: { backgroundColor: c.primarySoft },
  pill_amber: { backgroundColor: c.amberSoft },
  pill_blue: { backgroundColor: c.blueSoft },
  pill_danger: { backgroundColor: c.dangerSoft },
  pillText: { fontFamily: f, fontSize: 11, fontWeight: "700" },
  pillText_neutral: { color: c.muted },
  pillText_green: { color: c.primary },
  pillText_amber: { color: "#9A5C00" },
  pillText_blue: { color: c.blue },
  pillText_danger: { color: c.danger },
  button: {
    minHeight: 52,
    paddingHorizontal: 18,
    borderRadius: r.md,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderBottomWidth: 1,
    shadowColor: "#09090B",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0,
    shadowRadius: 8,
    elevation: 0,
  },
  buttonCompact: { minHeight: 42, paddingHorizontal: 14 },
  buttonPressed: {
    transform: [{ translateY: 1 }],
    borderBottomWidth: 1,
    shadowOpacity: 0.04,
  },
  buttonDim: { opacity: 0.6 },
  button_primary: { backgroundColor: c.lime, borderColor: c.lime },
  button_secondary: { backgroundColor: c.surface, borderColor: "#D7E2D9" },
  button_danger: { backgroundColor: c.dangerSoft, borderColor: c.dangerSoft },
  button_ghost: { backgroundColor: "transparent", borderColor: c.line },
  buttonLabel: { fontFamily: f, fontSize: 15, fontWeight: "700" },
  buttonLabel_primary: { color: c.ink },
  buttonLabel_secondary: { color: c.primary },
  buttonLabel_danger: { color: c.danger },
  buttonLabel_ghost: { color: c.ink },
  metric: { flex: 1, gap: 5 },
  metricValue: { fontFamily: f, fontSize: 25, fontWeight: "700", color: c.ink, letterSpacing: -0.6, fontVariant: ['tabular-nums'] },
  metricSuffix: { fontSize: 12, color: c.muted },
  metricLabel: { fontFamily: f, color: c.muted, fontSize: 12, lineHeight: 16 },
  infoRow: {
    minHeight: 48,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: s.lg,
    borderBottomWidth: 1,
    borderBottomColor: c.line,
  },
  noBorder: { borderBottomWidth: 0 },
  infoLabel: { fontFamily: f, color: c.muted, fontSize: 14 },
  infoValue: {
    fontFamily: f,
    color: c.ink,
    fontWeight: "700",
    fontSize: 14,
    textAlign: "right",
    flexShrink: 1,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
});

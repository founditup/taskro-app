import type { PropsWithChildren, ReactNode } from "react";
import {
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from "react-native";
import { useSafeBack } from "../../lib/useSafeBack";
import type { AccountRole } from "../../lib/auth";
import { Ionicons } from "@expo/vector-icons";
import { colors, font, radius, shadow } from "./theme";

export function Screen({
  children,
  scroll = true,
}: PropsWithChildren<{ scroll?: boolean }>) {
  const body = scroll ? (
    <ScrollView
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  ) : (
    <View style={styles.content}>{children}</View>
  );
  return <SafeAreaView style={styles.safe}>{body}</SafeAreaView>;
}

export function Header({
  title,
  subtitle,
  back = true,
  action,
  backRole,
  onBack,
}: {
  title: string;
  subtitle?: string;
  back?: boolean;
  action?: ReactNode;
  backRole?: AccountRole;
  onBack?: (()=>void)|undefined;
}) {
  const goBack = useSafeBack(backRole);
  return (
    <View style={styles.header}>
      {back ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={onBack ?? goBack}
          style={styles.iconButton}
        >
          <Ionicons name="arrow-back" size={25} color={colors.ink}/>
        </Pressable>
      ) : (
        <View style={styles.iconSpace} />
      )}
      <View style={styles.headerCopy}>
        <Text style={styles.headerTitle}>{title}</Text>
        {subtitle ? (
          <Text style={styles.headerSubtitle}>{subtitle}</Text>
        ) : null}
      </View>
      {action ?? <View style={styles.iconSpace} />}
    </View>
  );
}

export function Button({
  label,
  onPress,
  variant = "primary",
  disabled = false,
}: {
  label: string;
  onPress?: () => void;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        styles[variant],
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <Text
        style={[
          styles.buttonText,
          variant !== "primary" && styles.buttonTextDark,
          variant === "danger" && styles.buttonTextDanger,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function Field({
  label,
  hint,
  multiline,
  ...props
}: TextInputProps & { label: string; hint?: string }) {
  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        placeholderTextColor="#919A93"
        multiline={multiline}
        style={[styles.field, multiline && styles.multiline]}
        {...props}
      />
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

export function Card({ children, tint }: PropsWithChildren<{ tint?: string }>) {
  return (
    <View style={[styles.card, tint ? { backgroundColor: tint } : null]}>
      {children}
    </View>
  );
}
export function Eyebrow({ children }: PropsWithChildren) {
  return <Text style={styles.eyebrow}>{children}</Text>;
}
export function Title({ children }: PropsWithChildren) {
  return <Text style={styles.title}>{children}</Text>;
}
export function Body({
  children,
  muted = false,
}: PropsWithChildren<{ muted?: boolean }>) {
  return <Text style={[styles.body, muted && styles.muted]}>{children}</Text>;
}
export function Divider() {
  return <View style={styles.divider} />;
}

export function Segmented({
  items,
  value,
  onChange,
}: {
  items: string[];
  value: string;
  onChange: (next: string) => void;
}) {
  return (
    <View style={styles.segmented}>
      {items.map((item) => (
        <Pressable
          key={item}
          accessibilityRole="button"
          accessibilityState={{ selected: value === item }}
          onPress={() => onChange(item)}
          style={[styles.segment, value === item && styles.segmentActive]}
        >
          <Text
            style={[
              styles.segmentText,
              value === item && styles.segmentTextActive,
            ]}
          >
            {item}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: 20, paddingBottom: 44, gap: 16 },
  header: {
    minHeight: 60,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  headerCopy: { flex: 1 },
  headerTitle: {
    color: colors.ink,
    fontFamily: font,
    fontSize: 28,
    fontWeight: "700",
    letterSpacing: -.7,
  },
  headerSubtitle: {
    color: colors.muted,
    fontFamily: font,
    fontSize: 12,
    marginTop: 2,
  },
  iconButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.line,
    ...shadow,
  },
  iconText: { fontSize: 30, lineHeight: 31, color: colors.ink },
  iconSpace: { width: 42 },
  button: {
    minHeight: 58,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 22,
    borderWidth: 1,
    borderBottomWidth: 1,
  },
  primary: { backgroundColor: colors.lime, borderColor: colors.lime },
  secondary: { backgroundColor: colors.surface, borderColor: colors.line },
  ghost: { backgroundColor: colors.surface, borderColor: colors.line },
  danger: { backgroundColor: "#FBE4E1", borderColor: "#F8C7C1" },
  pressed: {
    opacity: 0.9,
    transform: [{ translateY: 2 }],
    borderBottomWidth: 1,
  },
  disabled: { opacity: 0.45 },
  buttonText: {
    color: colors.ink,
    fontFamily: font,
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: -.7,
  },
  buttonTextDark: { color: colors.ink },
  buttonTextDanger: { color: colors.danger },
  fieldWrap: { gap: 7 },
  label: { alignSelf: "flex-start", backgroundColor: colors.canvas, zIndex: 1, paddingHorizontal: 7, marginLeft: 14, marginBottom: -10,
    color: colors.ink,
    fontFamily: font,
    fontSize: 14,
    fontWeight: "700",
  },
  field: {
    minHeight: 64,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: "#D4D6CE",
    paddingHorizontal: 16,
    color: colors.ink,
    fontFamily: font,
    fontSize: 16,
  },
  multiline: { minHeight: 152, paddingTop: 15, textAlignVertical: "top" },
  hint: { color: colors.muted, fontFamily: font, fontSize: 12 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.line,
    ...shadow,
  },
  eyebrow: {
    color: colors.ink,
    fontFamily: font,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: -.7,
    textTransform: "uppercase",
  },
  title: {
    color: colors.ink,
    fontFamily: font,
    fontSize: 32,
    lineHeight: 38,
    fontWeight: "800",
    letterSpacing: -.7,
  },
  body: { color: colors.ink, fontFamily: font, fontSize: 16, lineHeight: 23 },
  muted: { color: colors.muted },
  divider: { height: 1, backgroundColor: colors.line },
  segmented: {
    flexDirection: "row",
    padding: 4,
    backgroundColor: "#F1F4EE",
    borderRadius: radius.md,
  },
  segment: {
    flex: 1,
    minHeight: 40,
    borderRadius: radius.sm,
    justifyContent: "center",
    alignItems: "center",
  },
  segmentActive: {
    backgroundColor: colors.surface,
    shadowColor: "#09090B",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  segmentText: {
    color: colors.muted,
    fontFamily: font,
    fontWeight: "700",
    fontSize: 13,
  },
  segmentTextActive: { color: colors.ink },
});

import { useCallback, useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams, type Href } from "expo-router";
import {
  Body,
  Button,
  Card,
  Header,
  Screen,
} from "../../src/features/customer/ui";
import { colors, radius } from "../../src/features/customer/theme";
import { MapplsMap, googlePointMetadata, type MapPoint } from "../../src/features/maps";
import { requireSupabase } from "../../src/lib/supabase";
import {
  useLive,
  rows,
  userId,
  LoadState,
  type Task,
  stopLabel,
  statusLabel,
  taskStatusLabel,
  terminal,
} from "../../src/features/customer/live";
import { loadDraft, submitDraft } from "../../src/features/customer/draft";
import { ManualPriceCard, type ManualPriceFields } from "../../src/features/customer/ManualPriceCard";
import { CustomerCompletionCode } from "../../src/features/customer/CustomerCompletionCode";
import { TaskMediaCard } from "../../src/features/customer/TaskMediaCard";
import { HeroWorkNotes } from "../../src/features/hero/work-notes";
import { uploadTaskMedia } from "../../src/features/customer/taskMedia";
export default function Track() {
  const [resuming, setResuming] = useState(false);
  const [resumeError, setResumeError] = useState("");
  const [cancelPrompt, setCancelPrompt] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState("");
  const { id } = useLocalSearchParams<{
    id?: string;
  }>();
  const result = useLive(
    useCallback(async () => {
      if (!id) throw new Error("Select a task from My tasks to track it.");
      const client = requireSupabase();
      const tasks = await rows<Task & ManualPriceFields>(
        client
          .from("tasks")
          .select("*,task_stops(*),task_pricing_entries(id,kind,actor_id,message,amount_paise)")
          .order("id", { referencedTable: "task_pricing_entries", ascending: false })
          .eq("id", id)
          .eq("customer_id", await userId()),
      );
      const task = tasks[0];
      if (!task) throw new Error("This task is unavailable.");
      const [events, locations, heroes, conversations, evidence, quotes] =
        await Promise.all([
          rows<{
            id: string;
            event_type: string;
            to_status: string | null;
            occurred_at: string;
          }>(
            client
              .from("task_events")
              .select("id,event_type,to_status,occurred_at")
              .eq("task_id", id)
              .order("occurred_at"),
          ),
          rows<{
            latitude: number;
            longitude: number;
            recorded_at: string;
          }>(
            client
              .from("hero_locations")
              .select("latitude,longitude,recorded_at")
              .eq("task_id", id)
              .order("recorded_at", { ascending: false })
              .limit(1),
          ),
          task.assigned_hero_id
            ? rows<{
                full_name: string;
              }>(
                client
                  .from("profiles")
                  .select("full_name")
                  .eq("id", task.assigned_hero_id),
              )
            : Promise.resolve([]),
          rows<{
            id: string;
          }>(client.from("conversations").select("id").eq("task_id", id)),
          rows<{
            id: string;
            kind: string;
            note: string | null;
            storage_path: string | null;
          }>(
            client
              .from("task_proofs")
              .select("id,kind,note,storage_path")
              .eq("task_id", id)
              .order("created_at"),
          ),
          task.booking_mode === "quote"
            ? rows<{ id: string }>(
                client
                  .from("task_quotes")
                  .select("id")
                  .eq("task_id", id)
                  .eq("status", "pending"),
              )
            : Promise.resolve([]),
        ]);
      const proofs = await Promise.all(
        evidence.map(async (proof) => {
          const signed = proof.storage_path
            ? await client.storage
                .from("proofs")
                .createSignedUrl(proof.storage_path, 300)
            : null;
          return { ...proof, url: signed?.data?.signedUrl ?? null };
        }),
      );
      return {
        task,
        events,
        location: locations[0],
        locationIsRecent:
          !!locations[0] &&
          Date.now() - new Date(locations[0].recorded_at).getTime() < 120000,
        hero: heroes[0],
        conversation: conversations[0],
        proofs,
        quoteCount: quotes.length,
        pricingExpired: !!task.expires_at && Date.parse(task.expires_at) <= Date.now(),
      };
    }, [id]),
    [
      "tasks",
      "task_stops",
      "task_events",
      "hero_locations",
      "conversations",
      "task_quotes",
      "task_pricing_entries",
    ],
  );
  const data = result.data;
  const manualReview = !!data && !["collecting", "legacy"].includes(data.task.pricing_status);
  const recentLocation = !!data?.locationIsRecent;
  const points: MapPoint[] = data
    ? [...data.task.task_stops]
        .sort((a, b) => a.sequence_no - b.sequence_no)
        .map((stop) => ({
          id: stop.id,
          label: stopLabel(stop),
          ...googlePointMetadata(stop.address_snapshot),
          latitude: Number(stop.latitude),
          longitude: Number(stop.longitude),
          kind:
            stop.kind === "pickup"
              ? "pickup"
              : stop.kind === "dropoff"
                ? "dropoff"
                : "task",
        }))
    : [];
  if (data?.location && recentLocation)
    points.push({
      id: "hero",
      label: data.hero?.full_name || "TaskHero",
      latitude: Number(data.location.latitude),
      longitude: Number(data.location.longitude),
      kind: "hero",
    });
  async function resumeBooking() {
    if (!data?.task.idempotency_key || resuming) return;
    setResuming(true);
    setResumeError("");
    try {
      const draft = await loadDraft(data.task.idempotency_key);
      await submitDraft(draft, taskId => uploadTaskMedia(draft, taskId));
      await result.refresh();
    } catch (cause) {
      setResumeError(
        cause instanceof Error ? cause.message : "Could not resume booking.",
      );
    } finally {
      setResuming(false);
    }
  }
  async function cancelBooking() {
    if (
      !data ||
      cancelling ||
      !["draft", "payment_pending", "requested", "finding_hero"].includes(
        data.task.status,
      )
    )
      return;
    setCancelling(true);
    setCancelError("");
    try {
      const response = await requireSupabase().rpc("transition_task_status", {
        p_task_id: data.task.id,
        p_to: "cancelled",
        p_expected_version: data.task.version,
        p_payload: { reason: "customer_cancelled" },
      });
      if (response.error) throw new Error(response.error.message);
      setCancelPrompt(false);
      await result.refresh();
    } catch (cause) {
      setCancelError(
        cause instanceof Error
          ? cause.message
          : "Could not cancel this booking. Please retry or contact support.",
      );
    } finally {
      setCancelling(false);
    }
  }
  return (
    <Screen>
      <Header
        title="Live task"
        subtitle={data?.task.task_number || "Task details"}
        action={
          <Pressable
            onPress={() =>
              router.push({
                pathname: "/(customer)/support",
                params: { task: id },
              })
            }
          >
            <Text style={styles.help}>Help</Text>
          </Pressable>
        }
      />
      <LoadState {...result} onRetry={result.refresh} />
      {data && !result.error && (
        <>
          {manualReview && (
            <ManualPriceCard key={data.task.id} task={data.task} expired={data.pricingExpired} refresh={result.refresh} />
          )}
          {points.length > 0 && (
            <View style={styles.mapWrap}>
              <MapplsMap points={points} height={286} showTraffic />
            </View>
          )}
          <Card>
            <Text style={styles.status}>
              {(taskStatusLabel(data.task) ?? statusLabel(data.task.status)).toUpperCase()}
            </Text>
            <Text style={styles.big}>{data.task.title}</Text>
            <Body>{data.task.description}</Body>
            {data.task.assigned_hero_id && <Text style={styles.updated}>
              {data.location
                ? recentLocation
                  ? `TaskHero location updated ${new Date(data.location.recorded_at).toLocaleTimeString()}`
                  : `TaskHero location is not live. Last shared ${new Date(data.location.recorded_at).toLocaleString()}.`
                : "No TaskHero location available yet. Your TaskHero can choose to share it from their task screen."}
            </Text>}
          </Card>
          <TaskMediaCard taskId={data.task.id} />
          <HeroWorkNotes key={data.task.id} taskId={data.task.id} />
          {data.task.status === "draft" ? manualReview ? null : (
            <Card>
              <Text style={styles.section}>Finish your booking</Text>
              <Body muted>
                This booking was not submitted. Resume it to find a TaskHero.
              </Body>
              {resumeError ? (
                <Text
                  accessibilityRole="alert"
                  style={{ color: colors.danger }}
                >
                  {resumeError}
                </Text>
              ) : null}
              <Button
                label={resuming ? "Submitting…" : "Resume booking"}
                disabled={resuming || !data.task.idempotency_key}
                onPress={() => void resumeBooking()}
              />
            </Card>
          ) : terminal.includes(data.task.status) ? null : (
            <Card>
              <Text style={styles.name}>
                {data.hero?.full_name ||
                  (data.task.status === "payment_pending"
                    ? "Awaiting payment verification"
                    : data.task.assigned_hero_id
                      ? "TaskHero assigned"
                      : "Finding a TaskHero")}
              </Text>
              <Body muted>
                {data.task.status === "payment_pending"
                  ? "This task is not available to TaskHeroes yet. View admin-issued payment details in Payments; assignment waits for separate verification."
                  : data.task.assigned_hero_id
                    ? "Updates appear as your TaskHero progresses."
                    : "You will see assignment updates here."}
              </Body>
              {data.task.status === "payment_pending" && data.task.payment_method === "online" ? <Button label="Pay via UPI / view QR" onPress={() => router.push({ pathname: "/(customer)/wallet", params: { task: data.task.id } })}/> : null}
              {data.conversation ? (
                <Button
                  label="Chat & calls"
                  variant="secondary"
                  onPress={() =>
                    router.push({
                      pathname: "/(customer)/messages",
                      params: { conversation: data.conversation!.id, task: id },
                    })
                  }
                />
              ) : (
                <Body muted>
                  Chat becomes available after a TaskHero claims this task.
                </Body>
              )}
            </Card>
          )}
          {data.task.booking_mode === "quote" &&
          !data.task.assigned_hero_id &&
          ["requested", "finding_hero"].includes(data.task.status) ? (
            <Card>
              <Text style={styles.section}>TaskHero offers</Text>
              <Body muted>
                {data.quoteCount
                  ? `${data.quoteCount} quote${data.quoteCount === 1 ? "" : "s"} ready to compare`
                  : "Quotes will appear as TaskHeroes respond."}
              </Body>
              <Button
                label="View quotes"
                variant="secondary"
                onPress={() =>
                  router.push(
                    `/(customer)/quotes?taskId=${encodeURIComponent(data.task.id)}` as Href,
                  )
                }
              />
            </Card>
          ) : null}
          {data.proofs.length > 0 && (
            <Card>
              <Text style={styles.section}>TaskHero evidence</Text>
              {data.proofs.map((proof) => (
                <View key={proof.id} style={{ marginBottom: 14 }}>
                  <Body>
                    {statusLabel(proof.kind)}
                    {proof.note ? ` · ${proof.note}` : ""}
                  </Body>
                  {proof.url ? (
                    <Image
                      source={{ uri: proof.url }}
                      style={{ width: "100%", height: 220, borderRadius: 14 }}
                      resizeMode="contain"
                    />
                  ) : (
                    <Body muted>
                      Image unavailable. Please contact support before
                      confirming.
                    </Body>
                  )}
                </View>
              ))}
            </Card>
          )}
          {data.task.status === "awaiting_confirmation" && (
            <>
              <CustomerCompletionCode taskId={data.task.id} taskStatus={data.task.status} />
              <Button
                label="Report an issue"
                variant="secondary"
                onPress={() => router.push({ pathname: "/(customer)/support", params: { task: id } })}
              />
            </>
          )}
          <Card>
            <Text style={styles.section}>Task progress</Text>
            {data.events.length ? (
              data.events.map((event) => (
                <View key={event.id} style={styles.step}>
                  <View style={styles.stepCopy}>
                    <Text style={styles.stepLabel}>
                      {statusLabel(event.to_status || event.event_type)}
                    </Text>
                    <Text style={styles.stepTime}>
                      {new Date(event.occurred_at).toLocaleString()}
                    </Text>
                  </View>
                </View>
              ))
            ) : (
              <Body muted>No progress events yet.</Body>
            )}
          </Card>
          {["draft", "payment_pending", "requested", "finding_hero"].includes(
            data.task.status,
          ) && (
            <Card>
              <Text style={styles.section}>Need to cancel?</Text>
              <Body muted>
                You can cancel before a TaskHero is assigned. This cannot be
                undone.
              </Body>
              {cancelError ? (
                <Text
                  accessibilityRole="alert"
                  style={{ color: colors.danger }}
                >
                  {cancelError}
                </Text>
              ) : null}
              {cancelPrompt ? (
                <>
                  <Button
                    label={cancelling ? "Cancelling…" : "Yes, cancel booking"}
                    disabled={cancelling}
                    onPress={() => void cancelBooking()}
                  />
                  <Button
                    label="Keep booking"
                    variant="secondary"
                    disabled={cancelling}
                    onPress={() => setCancelPrompt(false)}
                  />
                </>
              ) : (
                <Button
                  label="Cancel booking"
                  variant="secondary"
                  onPress={() => setCancelPrompt(true)}
                />
              )}
            </Card>
          )}
        </>
      )}
      <Button
        label="My tasks"
        variant="ghost"
        onPress={() => router.replace("/(customer)/tasks")}
      />
    </Screen>
  );
}
const styles = StyleSheet.create({
  help: { color: colors.green, fontWeight: "700", padding: 10 },
  mapWrap: {
    position: "relative",
    borderRadius: radius.lg,
    overflow: "hidden",
  },
  eta: {
    position: "absolute",
    left: 14,
    bottom: 14,
    backgroundColor: "rgba(255,255,255,.96)",
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 14,
  },
  etaMain: { color: colors.ink, fontWeight: "800", fontSize: 18 },
  etaSub: { color: colors.muted, fontSize: 10, marginTop: 2 },
  live: {
    position: "absolute",
    right: 14,
    top: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(255,255,255,.96)",
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 99,
  },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: "#19A456" },
  liveText: {
    fontSize: 9,
    fontWeight: "800",
    color: colors.green,
    letterSpacing: 1,
  },
  statusHead: { flexDirection: "row", alignItems: "center" },
  status: {
    color: colors.green,
    fontWeight: "700",
    fontSize: 11,
    letterSpacing: 1,
  },
  big: { color: colors.ink, fontSize: 19, fontWeight: "700", marginTop: 6 },
  pulse: {
    marginLeft: "auto",
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: "#53B878",
  },
  updated: { color: colors.muted, fontSize: 12, marginTop: 7 },
  hero: { flexDirection: "row", gap: 12, alignItems: "center" },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.blue,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontWeight: "700", color: colors.green },
  name: { color: colors.ink, fontSize: 17, fontWeight: "700" },
  rating: { color: colors.muted, fontSize: 11, marginTop: 3 },
  vehicle: { color: colors.muted, fontSize: 11, marginTop: 3 },
  actions: { flexDirection: "row", gap: 10, marginTop: 16 },
  section: {
    color: colors.ink,
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 14,
  },
  step: { flexDirection: "row", minHeight: 57 },
  stepRail: { width: 28, alignItems: "center" },
  stepDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: "#C3CBC5",
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  stepDone: { backgroundColor: colors.green, borderColor: colors.green },
  check: { color: colors.white, fontSize: 10, fontWeight: "700" },
  stepLine: { flex: 1, width: 2, backgroundColor: colors.line },
  stepLineDone: { backgroundColor: colors.green },
  stepCopy: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    paddingTop: 1,
  },
  stepLabel: { color: colors.ink, fontWeight: "700", fontSize: 13 },
  stepPending: { color: colors.muted, fontWeight: "600" },
  stepTime: { color: colors.muted, fontSize: 11 },
  safetyTitle: { color: colors.ink, fontWeight: "700", fontSize: 17 },
  safetyBody: {
    color: colors.muted,
    marginTop: 5,
    fontSize: 13,
    lineHeight: 18,
  },
  share: { color: colors.green, fontWeight: "700", marginTop: 12 },
});

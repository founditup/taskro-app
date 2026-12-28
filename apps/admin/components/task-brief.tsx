"use client";

import { useEffect, useState } from "react";
import { getSupabase, requireAdmin } from "@/lib/supabase";

const labels: Record<string, string> = {
  vehicleMode: "Vehicle requirement", driving_only: "Driving skills only", with_vehicle: "Helper brings the vehicle",
  helperRequirements: "Helper requirements", helperType: "Helper type", vehicleType: "Vehicle", vehicle: "Vehicle",
  duration: "Duration", durationUnit: "Duration unit", durationValue: "Duration", durationCount: "Duration count", locationMode: "Locations",
  regular: "Regular helper", heavy: "Heavy helper", two_wheeler: "2-wheel vehicle", three_wheeler: "3-wheel vehicle", four_wheeler: "4-wheel vehicle",
  none: "No vehicle", "2w": "2-wheel vehicle", "3w": "3-wheel vehicle", "4w": "4-wheel vehicle", single: "Single location", multi: "Multiple locations", hours: "Hours", days: "Days",
};
function label(value: string) { return labels[value] || value.replace(/([a-z])([A-Z])/g, "$1 $2").replaceAll("_", " "); }

export function InstructionDetails({ value }: { value: unknown }) {
  let parsed = value;
  if (typeof value === "string") { try { parsed = JSON.parse(value); } catch { /* Legacy free text remains readable. */ } }
  function render(item: unknown, depth = 0): React.ReactNode {
    if (item == null || item === "") return <span className="text-slate-500">Not provided</span>;
    if (typeof item === "boolean") return item ? "Yes" : "No";
    if (typeof item !== "object") return labels[String(item)] || String(item);
    if (depth > 8) return "Additional nested details unavailable";
    if (Array.isArray(item)) return <ul className="list-disc space-y-2 pl-4">{item.map((entry, index) => <li key={index}>{render(entry, depth + 1)}</li>)}</ul>;
    return <dl className="space-y-3">{Object.entries(item).map(([key, entry]) => <div key={key}><dt className="mb-1 font-medium capitalize text-slate-500">{label(key)}</dt><dd className="whitespace-pre-wrap break-words">{render(entry, depth + 1)}</dd></div>)}</dl>;
  }
  return <div className="whitespace-pre-wrap break-words">{render(parsed)}</div>;
}

type Media = { id: string; kind: string; storage_path: string; mime_type: string; url?: string; error?: string };
export function TaskBriefMedia({ taskId }: { taskId: string }) {
  const [media, setMedia] = useState<Media[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let alive = true;
    setLoading(true); setError(""); setMedia([]);
    void (async () => {
      try {
        await requireAdmin();
        const db = getSupabase();
        const response = await db.from("task_media").select("id,kind,storage_path,mime_type").eq("task_id", taskId).order("created_at");
        if (response.error) throw new Error(response.error.message);
        const items = await Promise.all(((response.data || []) as Media[]).map(async item => {
          const signed = await db.storage.from("task-request-media").createSignedUrl(item.storage_path, 600);
          return { ...item, url: signed.data?.signedUrl, error: signed.error?.message };
        }));
        if (alive) setMedia(items);
      } catch (cause) { if (alive) setError(cause instanceof Error ? cause.message : "Could not load task media."); }
      finally { if (alive) setLoading(false); }
    })();
    return () => { alive = false; };
  }, [taskId, revision]);
  return <section className="my-6 space-y-3 rounded-xl border p-4"><h3 className="font-semibold">Customer voice / video brief</h3>
    {loading ? <p role="status" className="text-sm text-slate-500">Loading saved media…</p> : error ? <p role="alert" className="text-sm text-red-700">{error}</p> : media.length ? media.map((item, index) => <div key={item.id} className="space-y-2"><p className="text-sm capitalize">{item.kind} brief {index + 1}</p>{item.error || !item.url ? <p role="alert" className="text-sm text-red-700">{item.error || "Media unavailable"}</p> : item.kind === "audio" ? <audio controls preload="none" className="w-full" aria-label={`Customer audio brief ${index + 1}`} src={item.url} onError={() => setError("Audio could not play. Refresh media to renew the private link or retry.")}/> : item.kind === "video" ? <video controls preload="none" className="w-full" aria-label={`Customer video brief ${index + 1}`} src={item.url} onError={() => setError("Video could not play. Refresh media to renew the private link or retry.")}/> : <p>Unsupported media type</p>}</div>) : <p className="text-sm text-slate-500">No saved media visible to this account.</p>}
    <button type="button" disabled={loading} onClick={() => setRevision(value => value + 1)} className="text-sm font-medium text-green-700 disabled:opacity-50">Refresh media</button><p className="text-xs text-slate-500">Private links expire after 10 minutes. Access follows your current account permissions.</p>
  </section>;
}

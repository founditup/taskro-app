"use client";

import { useEffect, useState } from "react";
import { getSupabase, requireAdmin } from "@/lib/supabase";

import { SavedStopsMap } from "./saved-stops-map";
import { googleMapsOpenUrl } from "@taskro/maps";
import { validCoordinates } from "@/lib/coordinates";

type TaskStop = {
  id: string;
  sequence_no: number;
  kind: string;
  address_snapshot: { label?: string; google_maps_url?: string; google_maps_embed_url?: string } | null;
  latitude: number;
  longitude: number;
};

function directionsUrl(stops: TaskStop[]) {
  const last = stops[stops.length - 1]!;
  const first = stops[0]!;
  const url = new URL("https://www.google.com/maps/dir/");
  url.searchParams.set("api", "1");
  url.searchParams.set("origin", `${first.latitude},${first.longitude}`);
  url.searchParams.set("destination", `${last.latitude},${last.longitude}`);
  if (stops.length > 2) url.searchParams.set("waypoints", stops.slice(1,-1).map(s => `${s.latitude},${s.longitude}`).join("|"));
  return url.toString();
}

export function TaskLocations({ taskId }: { taskId: string }) {
  const [stops, setStops] = useState<TaskStop[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "empty" | "error">("loading");
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    setState("loading"); setStops([]); setError("");
    void (async () => {
      try {
        await requireAdmin();
        const result = await getSupabase().from("task_stops")
          .select("id,sequence_no,kind,address_snapshot,latitude,longitude")
          .eq("task_id", taskId).order("sequence_no");
        if (result.error) throw result.error;
        if (!active) return;
        const valid = (result.data ?? []).filter(stop => validCoordinates(stop.latitude, stop.longitude)) as TaskStop[];
        setStops(valid);
        setState(valid.length ? "ready" : "empty");
      } catch (caught) {
        if (active) { setError(caught instanceof Error ? caught.message : "Task stops unavailable"); setState("error"); }
      }
    })();
    return () => { active = false; };
  }, [taskId]);

  return <section className="mt-6 rounded-2xl border border-slate-200 p-4">
    <div className="flex items-center justify-between gap-3"><div><h3 className="font-semibold text-slate-900">Task locations</h3><p className="mt-1 text-xs text-slate-500">Customer-saved pins, ordered by visit</p></div>{stops.length > 1 && <a className="text-sm font-semibold text-green-700 underline" href={directionsUrl(stops)} target="_blank" rel="noopener noreferrer">Open directions</a>}</div>
    {state === "loading" && <p className="mt-4 text-sm text-slate-500">Loading saved stops…</p>}
    {state === "empty" && <p className="mt-4 text-sm text-slate-500">No exact stop pins were saved for this booking.</p>}
    {state === "error" && <p role="alert" className="mt-4 text-sm text-red-700">Could not load stops: {error}</p>}
    {state === "ready" && <><div className="mt-4"><SavedStopsMap stops={stops} /></div><ol className="mt-4 space-y-2">{stops.map(stop => <li key={stop.id} className="flex items-start gap-3 rounded-xl bg-slate-50 p-3 text-sm"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#17683f] text-xs font-bold text-white">{stop.sequence_no + 1}</span><div className="min-w-0 flex-1"><p className="font-semibold text-slate-900">{stop.address_snapshot?.label || stop.kind.replaceAll("_", " ")}</p><p className="mt-1 text-xs text-slate-500">{Number(stop.latitude).toFixed(6)}, {Number(stop.longitude).toFixed(6)}</p></div><a className="shrink-0 text-xs font-semibold text-green-700 underline" href={googleMapsOpenUrl({lat:Number(stop.latitude),lng:Number(stop.longitude),googleMapsUrl:stop.address_snapshot?.google_maps_url})} target="_blank" rel="noopener noreferrer">Open</a></li>)}</ol></>}
  </section>;
}

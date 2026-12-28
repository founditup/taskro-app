"use client";

import { useEffect, useState } from "react";
import { getSupabase, requireAdmin } from "@/lib/supabase";

type WorkNote = { body: string; updated_at: string };

export function AdminHeroWorkNotes({ taskId }: { taskId: string }) {
  const [note, setNote] = useState<WorkNote | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let alive = true;
    setLoading(true); setError(""); setNote(null);
    void (async () => {
      try {
        await requireAdmin();
        const result = await getSupabase().from("task_hero_work_notes")
          .select("body,updated_at").eq("task_id", taskId).maybeSingle();
        if (result.error) throw new Error(result.error.message);
        if (alive) setNote(result.data as WorkNote | null);
      } catch (cause) {
        if (alive) setError(cause instanceof Error ? cause.message : "Could not load TaskHero work notes.");
      } finally { if (alive) setLoading(false); }
    })();
    return () => { alive = false; };
  }, [taskId, revision]);
  return <section className="my-6 space-y-3 rounded-xl border p-4">
    <h3 className="font-semibold">TaskHero work notes</h3>
    <p className="text-xs text-slate-500">Extra work details shared by the assigned TaskHero.</p>
    {loading ? <p role="status" className="text-sm text-slate-500">Loading work notes…</p>
      : error ? <p role="alert" className="text-sm text-red-700">{error}</p>
      : <><p className="whitespace-pre-wrap break-words text-sm">{note?.body || "No work notes added yet."}</p>
        {note && <p className="text-xs text-slate-500">Updated {new Date(note.updated_at).toLocaleString()}</p>}</>}
    <button type="button" disabled={loading} onClick={() => setRevision(value => value + 1)} className="text-sm font-medium text-green-700 disabled:opacity-50">Refresh work notes</button>
  </section>;
}

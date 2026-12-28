"use client";

import { useCallback, useEffect, useState } from "react";
import { EditorContent, useEditor, type JSONContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { ImagePlus, MonitorPlay, Plus, RefreshCw, Save, Trash2 } from "lucide-react";
import { getSupabase, requireAdmin } from "@/lib/supabase";

type Audience = "customer" | "hero";
type Kind = "hero" | "promotion";
type Content = {
  id: string; audience: Audience; kind: Kind; headline: string; subtitle: string;
  body: JSONContent; image_path: string | null; background_hex: string;
  cta_label: string; cta_target: string | null; sort_order: number;
  is_published: boolean; starts_at: string | null; ends_at: string | null; updated_at: string;
};
const emptyBody: JSONContent = { type: "doc", content: [{ type: "paragraph" }] };
const targets = [
  ["", "No button"], ["book", "Book a task"], ["services", "Explore services"],
  ["tasks", "My tasks"], ["hero_nearby", "TaskHero order inbox"], ["hero_kyc", "TaskHero verification"],
] as const;
const imageTypes: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/avif": "avif" };

function plainText(node: JSONContent): string {
  return [node.text || "", ...(node.content || []).map(plainText)].join(" ").replace(/\s+/g, " ").trim();
}
function publicImage(path: string | null): string | null {
  return path ? getSupabase().storage.from("campaigns").getPublicUrl(path).data.publicUrl : null;
}
function previewTextColor(hex: string) {
  const channels = [1, 3, 5].map(position => parseInt(hex.slice(position, position + 2), 16) / 255)
    .map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4);
  return .2126 * channels[0] + .7152 * channels[1] + .0722 * channels[2] > .45 ? "#14271d" : "#fff";
}
function localDate(value: string | null | undefined) {
  if (!value) return "";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
function publicationLabel(item: Content) {
  if (!item.is_published) return "Draft";
  const now = Date.now();
  if (item.ends_at && Date.parse(item.ends_at) <= now) return "Ended";
  if (item.starts_at && Date.parse(item.starts_at) > now) return "Scheduled";
  return "Published";
}
function readableError(cause: unknown) { return typeof cause === "object" && cause !== null && "message" in cause && typeof cause.message === "string" ? cause.message : "The request failed. Please retry."; }

function RichBody({ body }: { body: JSONContent }) {
  function inline(node: JSONContent, index: number): React.ReactNode {
    if (node.type === "hardBreak") return <br key={index}/>;
    let value: React.ReactNode = node.text || (node.content || []).map(inline);
    if (node.marks?.some(mark => mark.type === "bold")) value = <strong>{value}</strong>;
    if (node.marks?.some(mark => mark.type === "italic")) value = <em>{value}</em>;
    return <span key={index}>{value}</span>;
  }
  function block(node: JSONContent, index: number): React.ReactNode {
    if (node.type === "bulletList") return <ul key={index} className="list-disc pl-5">{(node.content || []).map(block)}</ul>;
    if (node.type === "orderedList") return <ol key={index} className="list-decimal pl-5">{(node.content || []).map(block)}</ol>;
    if (node.type === "listItem") return <li key={index}>{(node.content || []).map(block)}</li>;
    if (node.type === "heading") return <h3 key={index} className="text-lg font-bold">{(node.content || []).map(inline)}</h3>;
    return <p key={index}>{(node.content || []).map(inline)}</p>;
  }
  return <div className="space-y-2 text-sm leading-6">{(body.content || []).map(block)}</div>;
}

function SlideshowPreview({ slides, compact = false, editingId }: { compact?: boolean; editingId?: string; slides: { id: string; headline: string; subtitle: string; body: JSONContent; background_hex: string; image: string | null; cta_label?: string; cta_target?: string | null }[] }) {
  const [index, setIndex] = useState(() => Math.max(0, slides.findIndex(slide => slide.id === editingId)));
  const [playing, setPlaying] = useState(false);
  const selected = slides[Math.min(index, slides.length - 1)];
  useEffect(() => {
    if (!playing || slides.length < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setTimeout(() => setIndex(value => (value + 1) % slides.length), 6000);
    return () => clearTimeout(timer);
  }, [playing, index, slides.length]);
  if (!selected) return null;
  const color = previewTextColor(selected.background_hex);
  const eyebrow = selected.body?.attrs?.editorial_story === true ? "EDITORIAL STORY" : compact ? "TASKRO · FEATURED" : "EVERYDAY HELP";
  return <><div className="overflow-hidden rounded-2xl" style={{ backgroundColor: selected.background_hex, color: compact || !selected.image ? color : "#fff" }}>
    {compact ? <div className="flex min-h-[148px]"><div className="min-w-0 flex-1 space-y-[7px] p-4"><p className="text-[10px] font-extrabold tracking-widest opacity-80">{eyebrow}</p><h3 className="text-xl font-extrabold leading-[25px]">{selected.headline || "Your headline"}</h3>{selected.subtitle && <p className="text-xs leading-[18px]">{selected.subtitle}</p>}{selected.cta_target && selected.cta_label && <span className="inline-flex rounded-lg px-[17px] py-[11px] text-[13px] font-extrabold" style={{ backgroundColor: color, color: selected.background_hex }}>{selected.cta_label}</span>}</div>{selected.image && <img src={selected.image} alt="Promotion artwork" className="min-h-[148px] w-[30%] object-cover"/>}</div> : <>

    {selected.image ? <><img src={selected.image} alt="Hero artwork" className="h-[200px] w-full bg-[#f5ead8] object-cover"/><div className="space-y-[10px] bg-[#124c33] p-5 text-white"><p className="text-[9px] font-bold tracking-widest text-[#e9f6ec]">{eyebrow}</p><h3 className="whitespace-pre-line text-[25px] font-bold leading-7">{selected.headline || "Your headline"}</h3>{selected.subtitle && <p className="text-sm leading-[21px] text-[#e9f6ec]">{selected.subtitle}</p>}<div className="text-[#e9f6ec]"><RichBody body={selected.body}/></div>{selected.cta_target && selected.cta_label ? <span className="inline-flex rounded-lg bg-white px-[13px] py-[11px] text-[11px] font-bold text-[#124c33]">{selected.cta_label}</span> : null}</div></> : <div className="space-y-3 p-6"><p className="text-[10px] font-bold uppercase tracking-[.16em] opacity-75">{eyebrow}</p><h3 className="text-2xl font-bold leading-tight">{selected.headline || "Your headline"}</h3><p className="text-sm opacity-90">{selected.subtitle}</p><RichBody body={selected.body}/>{selected.cta_target && selected.cta_label && <span className="inline-flex rounded-lg px-4 py-2 text-xs font-bold" style={{ backgroundColor: color, color: selected.background_hex }}>{selected.cta_label}</span>}</div>}</>}
  </div><div className="my-3 flex flex-wrap items-center justify-center gap-2" aria-label="Slideshow preview controls">
    {slides.map((slide, position) => <button key={slide.id} type="button" aria-label={`Preview slide ${position + 1}`} aria-pressed={index === position} onClick={() => { setPlaying(false); setIndex(position); }} className={`h-8 min-w-8 rounded-full text-xs font-semibold ${index === position ? "bg-green-700 text-white" : "bg-slate-100 text-slate-700"}`}>{position + 1}</button>)}
    {slides.length > 1 && <button type="button" onClick={() => setPlaying(value => !value)} className="rounded-full border px-3 py-2 text-xs">{playing ? "Pause preview" : "Play preview"}</button>}
  </div>{compact ? <div className="rounded-xl border border-dashed p-4 text-center text-xs text-slate-500">Local businesses appear below this carousel</div> : <div className="rounded-xl bg-[#17683f] p-4 text-center text-sm font-semibold text-white">Book a TaskHero ↗</div>}</>;
}

function CampaignEditor({ initial, placements, onSaved, onCancel }: { initial: Content | null; placements: Content[]; onSaved: () => void; onCancel: () => void }) {
  const [audience, setAudience] = useState<Audience>(initial?.audience || "customer");
  const [kind, setKind] = useState<Kind>(initial?.kind || "promotion");
  const [heroSlideshow, setHeroSlideshow] = useState(initial?.kind === 'promotion' && initial?.body?.attrs?.placement === 'hero');
  const [headline, setHeadline] = useState(initial?.headline || "");
  const [subtitle, setSubtitle] = useState(initial?.subtitle || "");
  const [background, setBackground] = useState(initial?.background_hex || "#103e2b");
  const [ctaLabel, setCtaLabel] = useState(initial?.cta_label || "");
  const [ctaTarget, setCtaTarget] = useState(initial?.cta_target || "");
  const [bookingCategory, setBookingCategory] = useState(typeof initial?.body?.attrs?.booking_category === 'string' ? initial.body.attrs.booking_category : '');
  const [editorialStory, setEditorialStory] = useState(initial?.body?.attrs?.editorial_story === true);
  const [sortOrder, setSortOrder] = useState(String(initial?.sort_order ?? 100));
  const [published, setPublished] = useState(initial?.is_published ?? false);
  const [startsAt, setStartsAt] = useState(localDate(initial?.starts_at));
  const [endsAt, setEndsAt] = useState(localDate(initial?.ends_at));
  const [file, setFile] = useState<File | null>(null);
  const [previewFile, setPreviewFile] = useState<string | null>(null);
  const [imagePath, setImagePath] = useState(initial?.image_path || null);
  const [body, setBody] = useState<JSONContent>(initial?.body || emptyBody);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const editor = useEditor({
    extensions: [StarterKit], content: initial?.body || emptyBody,
    immediatelyRender: false, onUpdate: ({ editor: instance }) => setBody(instance.getJSON()),
  });
  useEffect(() => {
    if (!file) { setPreviewFile(null); return; }
    const url = URL.createObjectURL(file); setPreviewFile(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  const image = previewFile || publicImage(imagePath);
  const now = Date.now();
  const previewSlides = [...placements.filter(item => item.id !== initial?.id && item.audience === audience && ((kind === 'hero' || heroSlideshow) ? (item.kind === 'hero' || item.body?.attrs?.placement === 'hero') : (item.kind === 'promotion' && item.body?.attrs?.placement !== 'hero')) && item.is_published
    && (!item.starts_at || Date.parse(item.starts_at) <= now) && (!item.ends_at || Date.parse(item.ends_at) > now)),
    { id: initial?.id || 'editing', headline, subtitle, body: { ...body, attrs: { ...body.attrs, editorial_story: editorialStory, placement: heroSlideshow ? 'hero' : undefined } }, background_hex: background, image_path: null, sort_order: Number(sortOrder) || 0, cta_label: ctaLabel, cta_target: ctaTarget }]
    .sort((left, right) => left.sort_order - right.sort_order || left.id.localeCompare(right.id))
    .map(item => ({ ...item, image: item.id === (initial?.id || 'editing') ? image : publicImage(item.image_path) }));

  function selectImage(next: File | undefined) {
    if (!next) return;
    if (!imageTypes[next.type]) { setError("Use a PNG, JPEG, WebP or AVIF image."); return; }
    if (next.size > 5 * 1024 * 1024) { setError("Images must be 5 MB or smaller."); return; }
    setFile(next); setError("");
  }
  async function createPoster() {
    try {
      if (headline.trim().length < 2) throw new Error("Add a headline before creating a promotional image.");
      const canvas = document.createElement("canvas"); canvas.width = 1200; canvas.height = 675;
      const ctx = canvas.getContext("2d"); if (!ctx) throw new Error("Image creation is unavailable in this browser.");
      const gradient = ctx.createLinearGradient(0, 0, 1200, 675);
      gradient.addColorStop(0, background); gradient.addColorStop(1, "#071b14");
      ctx.fillStyle = gradient; ctx.fillRect(0, 0, 1200, 675);
      ctx.strokeStyle = "rgba(255,255,255,.12)"; ctx.lineWidth = 2;
      for (const [x, y, radius] of [[1040, 120, 270], [1120, 460, 350], [785, 630, 145]]) {
        ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.fillStyle = "#b8f29d"; ctx.font = "800 27px system-ui";
      ctx.fillText("TASKRO  /  MADE FOR YOUR CITY", 72, 92);
      const drawLines = (value: string, x: number, y: number, width: number, lineHeight: number, maxLines: number) => {
        const words = value.trim().split(/\s+/); let line = "", count = 0;
        for (const word of words) {
          const next = line ? `${line} ${word}` : word;
          if (ctx.measureText(next).width > width && line) {
            ctx.fillText(line, x, y + count * lineHeight); count++; line = word;
            if (count >= maxLines) return count;
          } else line = next;
        }
        if (line && count < maxLines) { ctx.fillText(line, x, y + count * lineHeight); count++; }
        return count;
      };
      ctx.fillStyle = "#ffffff"; ctx.font = "800 78px system-ui";
      const lines = drawLines(headline, 72, 245, 1010, 91, 3);
      ctx.fillStyle = "#dceee0"; ctx.font = "400 31px system-ui";
      drawLines(subtitle, 76, 270 + lines * 91, 930, 44, 2);
      if (ctaLabel.trim()) { ctx.fillStyle = "#b8f29d"; ctx.fillRect(72, 568, 310, 64);
        ctx.fillStyle = "#103e2b"; ctx.font = "700 23px system-ui"; ctx.fillText(ctaLabel.trim().slice(0, 24), 96, 609); }
      const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error("Could not export the image.")), "image/png"));
      setFile(new File([blob], `taskro-promotion-${Date.now()}.png`, { type: "image/png" })); setError("");
    } catch (cause) { setError(readableError(cause)); }
  }
  async function save(event: React.FormEvent) {
    event.preventDefault(); if (saving) return;
    setSaving(true); setError("");
    try {
      const admin = await requireAdmin();
      if (!admin.roles.some(role => role === "super_admin" || role === "operations")) throw new Error("An operations or super-admin membership is required.");
      if (headline.trim().length < 2 || headline.trim().length > 100) throw new Error("Headline must be 2–100 characters.");
      if (subtitle.trim().length > 240) throw new Error("Subtitle must be at most 240 characters.");
      if (ctaTarget && !ctaLabel.trim()) throw new Error("Add a label for the call-to-action button.");
      if (bookingCategory.trim() && !/^[a-z0-9-]{2,60}$/.test(bookingCategory.trim())) throw new Error('Use the booking service slug, for example pickup or shopping.');
      if (!/^-?\d+$/.test(sortOrder)) throw new Error("Sort order must be a whole number.");
      const start = startsAt ? new Date(startsAt) : null;
      const end = endsAt ? new Date(endsAt) : null;
      if ((start && !Number.isFinite(start.getTime())) || (end && !Number.isFinite(end.getTime()))) throw new Error("Enter valid publication dates.");
      if (start && end && end <= start) throw new Error("End time must be after start time.");
      let nextImagePath = imagePath;
      if (file) {
        const path = `cms/${admin.id}/${crypto.randomUUID()}.${imageTypes[file.type]}`;
        const uploaded = await getSupabase().storage.from("campaigns").upload(path, file, { contentType: file.type, upsert: false, cacheControl: "3600" });
        if (uploaded.error) throw uploaded.error;
        setImagePath(path); setFile(null);
        nextImagePath = path;
      }
      const attributes = { ...body.attrs };
      if (heroSlideshow) attributes.placement = 'hero'; else delete attributes.placement;
      if (editorialStory) attributes.editorial_story = true; else delete attributes.editorial_story;
      if (bookingCategory.trim()) attributes.booking_category = bookingCategory.trim(); else delete attributes.booking_category;
      const payload = { headline: headline.trim(), subtitle: subtitle.trim(), body: { ...body, attrs: attributes },
        image_path: nextImagePath, background_hex: background, cta_label: ctaLabel.trim(),
        cta_target: ctaTarget || null, sort_order: Number(sortOrder), is_published: published, starts_at: start?.toISOString() || null, ends_at: end?.toISOString() || null, updated_by: admin.id };
      const response = initial
        ? await getSupabase().from("home_content").update(payload).eq("id", initial.id).select("id").single()
        : await getSupabase().from("home_content").insert({ ...payload, audience, kind, created_by: admin.id }).select("id").single();
      if (response.error) throw response.error;
      if (!response.data?.id) throw new Error("The database did not confirm the change.");
      onSaved();
    } catch (cause) { setError(readableError(cause)); }
    finally { setSaving(false); }
  }

  return <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(330px,.8fr)]">
    <form onSubmit={save} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
      <div><h2 className="text-lg font-semibold">{initial ? "Edit" : "Create"} {kind === "hero" || heroSlideshow ? "home hero slide" : "promotion slide"}</h2><p className="mt-1 text-xs text-slate-500">Use Home hero for the main banner, Hero slideshow for additional rotating banners, or Promotion for the small service-ad carousel above local businesses. Lower sort orders appear first within each placement. Drafts stay hidden from the app.</p></div>
      <div className="grid gap-4 sm:grid-cols-2"><label className="text-sm font-medium">App audience<select disabled={Boolean(initial)} value={audience} onChange={event => setAudience(event.target.value as Audience)} className="mt-2 w-full rounded-xl border p-3"><option value="customer">Customer</option><option value="hero">TaskHero</option></select></label><label className="text-sm font-medium">Placement<select disabled={Boolean(initial)} value={heroSlideshow ? "hero_slideshow" : kind} onChange={event => { setHeroSlideshow(event.target.value === "hero_slideshow"); setKind(event.target.value === "hero_slideshow" ? "promotion" : event.target.value as Kind); }} className="mt-2 w-full rounded-xl border p-3"><option disabled={!initial && placements.some(item => item.audience === audience && item.kind === 'hero')} value="hero">Home hero (one per audience)</option><option value="hero_slideshow">Hero slideshow / additional banner</option><option value="promotion">Promotion / small service ad</option></select></label></div>
      {initial && <p className="text-xs text-slate-500">Audience and placement are fixed after creation. Create a new draft to use a different placement.</p>}
      <label className="flex items-start gap-3 text-sm font-medium"><input type="checkbox" checked={editorialStory} onChange={event => setEditorialStory(event.target.checked)} className="mt-1"/><span>Editorial work story<span className="mt-1 block text-xs font-normal text-slate-500">Shows “Editorial story” in the app. Use this for an editor-written work showcase. Only describe completed work when backed by a real completed task; never invent jobs, outcomes or reviews.</span></span></label>
      <label className="block text-sm font-medium">Headline<input required minLength={2} maxLength={100} value={headline} onChange={event => setHeadline(event.target.value)} className="mt-2 w-full rounded-xl border p-3"/></label>
      <label className="block text-sm font-medium">Subtitle<textarea maxLength={240} value={subtitle} onChange={event => setSubtitle(event.target.value)} className="mt-2 min-h-20 w-full rounded-xl border p-3"/></label>
      <div><p className="mb-2 text-sm font-medium">Rich description</p><div className="mb-2 flex flex-wrap gap-2" role="toolbar" aria-label="Formatting controls">{[
        ["Bold", () => editor?.chain().focus().toggleBold().run(), editor?.isActive("bold")],
        ["Italic", () => editor?.chain().focus().toggleItalic().run(), editor?.isActive("italic")],
        ["Heading", () => editor?.chain().focus().toggleHeading({ level: 3 }).run(), editor?.isActive("heading", { level: 3 })],
        ["Bullets", () => editor?.chain().focus().toggleBulletList().run(), editor?.isActive("bulletList")],
        ["Numbers", () => editor?.chain().focus().toggleOrderedList().run(), editor?.isActive("orderedList")],
      ].map(([label, run, active]) => <button key={String(label)} type="button" aria-pressed={Boolean(active)} onClick={run as () => void} className={`rounded-lg border px-3 py-2 text-xs font-semibold ${active ? "border-green-700 bg-green-50 text-green-800" : "border-slate-200"}`}>{String(label)}</button>)}</div><EditorContent editor={editor} className="cms-editor min-h-28 rounded-xl border border-slate-200 p-3 text-sm"/></div>
      <div className="grid gap-2 sm:grid-cols-2"><label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-slate-300 p-4 text-sm font-medium text-green-800"><ImagePlus size={19}/>Upload image<input type="file" accept="image/png,image/jpeg,image/webp,image/avif" className="sr-only" onChange={event => selectImage(event.target.files?.[0])}/></label><button type="button" onClick={() => void createPoster()} className="flex items-center gap-3 rounded-xl border border-slate-300 p-4 text-left text-sm font-medium text-green-800"><ImagePlus size={19}/>Create branded graphic</button></div>
      <p className="text-xs leading-5 text-slate-500">PNG, JPEG, WebP or AVIF · up to 5 MB. Customer hero artwork appears in a 200px image above a dark evergreen panel with your editable headline, subtitle and button. Images need no baked-in text. Small promotion images crop to a portrait thumbnail on the right. Check the preview before publishing.</p>
      {(imagePath || file) && <button type="button" className="text-xs font-medium text-red-700 underline" onClick={() => { setImagePath(null); setFile(null); }}>Remove image from this placement</button>}
      <div className="grid gap-4 sm:grid-cols-2"><label className="text-sm font-medium">Background<input type="color" value={background} onChange={event => setBackground(event.target.value)} className="mt-2 h-12 w-full rounded-xl border p-1"/></label><label className="text-sm font-medium">Sort order<input type="number" value={sortOrder} onChange={event => setSortOrder(event.target.value)} className="mt-2 w-full rounded-xl border p-3"/></label></div>
      <div className="grid gap-4 sm:grid-cols-2"><label className="text-sm font-medium">Button destination<select value={ctaTarget} onChange={event => setCtaTarget(event.target.value)} className="mt-2 w-full rounded-xl border p-3">{targets.filter(([id]) => !id || (audience === "hero" ? id.startsWith("hero_") : !id.startsWith("hero_"))).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label><label className="text-sm font-medium">Button label<input maxLength={40} value={ctaLabel} onChange={event => setCtaLabel(event.target.value)} className="mt-2 w-full rounded-xl border p-3"/></label></div>
      <label className="flex items-center gap-3 text-sm font-medium"><input type="checkbox" checked={published} onChange={event => setPublished(event.target.checked)}/>Enable publication</label>
      <div className="grid gap-4 sm:grid-cols-2"><label className="text-sm font-medium">Starts at (local time)<input type="datetime-local" value={startsAt} onChange={event => setStartsAt(event.target.value)} className="mt-2 w-full rounded-xl border p-3"/></label><label className="text-sm font-medium">Ends at (local time)<input type="datetime-local" value={endsAt} onChange={event => setEndsAt(event.target.value)} className="mt-2 w-full rounded-xl border p-3"/></label></div>
      <p className="text-xs text-slate-500">Leave dates empty for no time limit. Publication must be enabled for the app to display this slide within its saved schedule.</p>
      {ctaTarget === 'book' && <label className="block text-sm font-medium">Booking service slug (optional)<input value={bookingCategory} maxLength={60} onChange={event => setBookingCategory(event.target.value)} placeholder="pickup, shopping, assistant, custom…" className="mt-2 w-full rounded-xl border p-3"/><span className="mt-1 block text-xs font-normal text-slate-500">Use the service slug from Categories. Leave empty for a custom task.</span></label>}
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <div className="flex gap-3"><button disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-[#17683f] px-5 py-3 text-sm font-semibold text-white disabled:opacity-50"><Save size={16}/>{saving ? "Saving…" : published ? "Save and publish" : "Save draft"}</button><button type="button" disabled={saving} onClick={onCancel} className="rounded-xl border px-5 py-3 text-sm">Cancel</button></div>
    </form>
    <div className="space-y-4"><div className="flex items-center gap-2 text-sm font-semibold"><MonitorPlay size={17}/>Live preview · {audience === "hero" ? "TaskHero" : "Customer"}</div>
      {audience === 'customer' ? <div className="mx-auto max-w-[390px] overflow-hidden rounded-[28px] border-[8px] border-slate-900 bg-white p-4 shadow-xl"><p className="mb-4 text-xs font-bold">9:41 · {kind === "promotion" && !heroSlideshow ? "Small promotion preview" : "Hero preview"}</p><SlideshowPreview key={`${audience}-${kind}-${heroSlideshow}`} slides={previewSlides} editingId={initial?.id || "editing"} compact={kind === "promotion" && !heroSlideshow}/></div> : <div className="mx-auto max-w-[390px] overflow-hidden rounded-[28px] border-[8px] border-slate-900 bg-white shadow-xl"><div className="h-8 bg-white px-5 pt-2 text-xs font-bold">9:41</div><div className="min-h-[420px] p-4"><div className="overflow-hidden rounded-2xl text-white" style={{ backgroundColor: background }}>
        {image && <img src={image} alt="Campaign preview" className="h-44 w-full object-cover"/>}
        <div className="space-y-3 p-6"><p className="text-[10px] font-bold uppercase tracking-[.16em] opacity-75">{editorialStory ? "Editorial story" : `Taskro · ${kind === "hero" ? "Home" : "Featured"}`}</p><h3 className="text-2xl font-bold leading-tight">{headline || "Your headline"}</h3><p className="text-sm opacity-90">{subtitle || "Your supporting message appears here."}</p><RichBody body={body}/>{ctaTarget && <span className="inline-flex rounded-lg bg-white px-4 py-2 text-xs font-bold text-[#103e2b]">{ctaLabel || "Button label"}</span>}</div>
      </div><div className="mt-6 text-center text-xs text-slate-400">{plainText(body) ? "Preview includes your rich description." : "Add rich text to show it here."}</div></div></div>}
      <p className="text-xs leading-5 text-slate-500">This preview includes your unsaved changes and published slides in the same placement. Small promotions show the headline, subtitle and button; rich descriptions appear in full-size cards. Files upload when you save and are publicly accessible by URL, including images attached to draft records. Upload artwork intended for public use.</p>
    </div>
  </div>;
}

export function ContentStudio({ roles, revision: externalRevision }: { roles: string[]; revision: number }) {
  const [items, setItems] = useState<Content[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<Content | null | undefined>(undefined);
  const [revision, setRevision] = useState(0);
  const canEdit = roles.some(role => role === "super_admin" || role === "operations");
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      await requireAdmin();
      const response = await getSupabase().from("home_content").select("*").order("audience").order("kind").order("sort_order");
      if (response.error) throw response.error;
      setItems((response.data || []) as Content[]);
    } catch (cause) { setError(readableError(cause)); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load, revision, externalRevision]);
  return <div className="space-y-6"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-semibold">Home content studio</h2><p className="mt-1 text-sm text-slate-500">WYSIWYG editor · upload images, create ads and publish ordered home slides. Home hero is the main banner; small promotion slides appear above local businesses. Edit any slide, set its sort order, then save as a draft or publish. Audio briefs are attached privately during booking, not broadcast as ads.</p></div><div className="flex gap-2"><button onClick={() => void load()} className="inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm"><RefreshCw size={15}/>Refresh</button>{canEdit && <button onClick={() => setEditing(null)} className="inline-flex items-center gap-2 rounded-xl bg-[#17683f] px-4 py-2 text-sm font-semibold text-white"><Plus size={16}/>Add image / slide</button>}</div></div>
    {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}. Check that the content-management migration has been applied to this Supabase project.</p>}
    {editing !== undefined && canEdit ? <CampaignEditor key={editing?.id || "new"} initial={editing} placements={items} onCancel={() => setEditing(undefined)} onSaved={() => { setEditing(undefined); setRevision(value => value + 1); }}/>
      : loading ? <p role="status" className="rounded-xl border bg-white p-6 text-sm">Loading placements…</p>
      : items.length ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{items.map(item => <div key={item.id} className="overflow-hidden rounded-2xl border bg-white shadow-card">{item.image_path ? <img src={publicImage(item.image_path) || ""} alt="" className="h-36 w-full object-cover"/> : <div className="h-20" style={{ background: item.background_hex }}/>}<div className="space-y-2 p-5"><p className="text-[10px] font-bold uppercase tracking-widest text-green-700">{item.audience} · {item.kind === "hero" ? "Home hero" : item.body?.attrs?.placement === "hero" ? "Hero slideshow" : "Small promotion"} · {publicationLabel(item)}</p><h3 className="text-lg font-semibold">{item.headline}</h3>{item.image_path && <p className="break-all text-xs text-slate-500">Asset: {item.image_path}</p>}{(item.starts_at || item.ends_at) && <p className="text-xs text-slate-500">{item.starts_at ? new Date(item.starts_at).toLocaleString("en-IN") : "No start limit"} → {item.ends_at ? new Date(item.ends_at).toLocaleString("en-IN") : "No end limit"}</p>}<p className="line-clamp-2 text-sm text-slate-500">{item.subtitle}</p><p className="text-xs text-slate-500">Order {item.sort_order}{item.body?.attrs?.editorial_story === true ? " · Editorial story" : ""}</p><p className="text-xs text-slate-400">Updated {new Date(item.updated_at).toLocaleString("en-IN")}</p>{canEdit && <button onClick={() => setEditing(item)} className="text-sm font-semibold text-green-700">Edit and preview</button>}</div></div>)}</div>
      : <div className="rounded-2xl border bg-white p-8"><h3 className="font-semibold">No placements yet</h3><p className="mt-2 text-sm text-slate-500">Create a draft, preview it, then publish it to the selected app.</p></div>}
    {canEdit && !editing && <p className="flex items-center gap-2 text-xs text-slate-400"><Trash2 size={13}/>Use draft mode to hide content without deleting live records.</p>}
  </div>;
}

"use client";

import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { getSupabase, requireAdmin } from "@/lib/supabase";
import { companyQrBucket, uploadCompanyQr, validateCompanyQr } from "@/lib/offline-payment-qr";

type Settings = { is_active: boolean; instructions: string; payment_link: string | null; upi_vpa: string | null; upi_payee: string | null; upi_qr_path: string | null; version: number; updated_at: string };
type Claim = { id: string; task_id: string; payment_id: string | null; amount_paise: number; payer_reference: string; proof_note: string; status: string; submitted_by: string; submitted_at: string; reviewed_by: string | null; reviewed_at: string | null; review_note: string | null; proof_storage_path: string | null };
type Task = { id: string; task_number: string; title: string; customer_budget_paise: number | null; payment_method: string; status: string; created_at: string };
type Payment = { id: string; task_id: string | null; status: string; provider: string; provider_reference: string | null; amount_paise: number; captured_paise: number; provider_payload: Record<string, unknown> | null; captured_at: string | null; created_at: string };
type UploadedProof = { taskId: string; file: File; path: string };
const proofBucket = "offline-payment-proofs";
const imageTypes: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };
const input = "mt-2 w-full rounded-xl border border-slate-200 bg-white p-3 text-sm outline-none focus:border-green-700";
const button = "rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50";
const money = (paise: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(paise / 100);
const errorText = (cause: unknown) => typeof cause === "object" && cause !== null && "message" in cause && typeof cause.message === "string" ? cause.message : "Request failed. Please retry.";

export function OfflinePayments({ adminId, roles, revision }: { adminId: string; roles: string[]; revision: number }) {
  const canConfigure = roles.some(role => ["super_admin", "finance", "operations"].includes(role));
  const canRecord = roles.some(role => ["super_admin", "finance"].includes(role));
  const canMonitor = roles.some(role => ["super_admin", "finance", "support"].includes(role));
  const [settings, setSettings] = useState<Settings | null>(null);
  const [form, setForm] = useState({ is_active: false, instructions: "", payment_link: "", upi_vpa: "", upi_payee: "", upi_qr_path: "" });
  const [claims, setClaims] = useState<Claim[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [reload, setReload] = useState(0);
  const [qr, setQr] = useState("");
  const [qrFile, setQrFile] = useState<File | null>(null);
  const [qrPreview, setQrPreview] = useState("");
  const [qrPreviewError, setQrPreviewError] = useState("");
  const [uploadedQr, setUploadedQr] = useState<{ file: File; path: string } | null>(null);
  const [qrFileKey, setQrFileKey] = useState(0);
  const [taskId, setTaskId] = useState("");
  const [reference, setReference] = useState("");
  const [proofNote, setProofNote] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [uploaded, setUploaded] = useState<UploadedProof | null>(null);
  const [fileKey, setFileKey] = useState(0);
  const [selectedTaskId, setSelectedTaskId] = useState("");
  const [proofUrl, setProofUrl] = useState("");
  const [proofError, setProofError] = useState("");
  const [openingProof, setOpeningProof] = useState(false);

  useEffect(() => {
    let live = true;
    setLoading(true); setError("");
    void (async () => {
      try {
        const identity = await requireAdmin();
        if (identity.id !== adminId) throw new Error("Session changed. Sign in again.");
        const [config, eligible] = await Promise.all([
          getSupabase().from("offline_payment_settings").select("is_active,instructions,payment_link,upi_vpa,upi_payee,upi_qr_path,version,updated_at").eq("id", 1).single(),
          getSupabase().from("tasks").select("id,task_number,title,customer_budget_paise,payment_method,status,created_at").eq("payment_method", "online").order("created_at", { ascending: false }).limit(100),
        ]);
        if (config.error) throw config.error;
        if (eligible.error) throw eligible.error;
        const taskIds = (eligible.data || []).map(task => task.id);
        const [reviews, recorded] = taskIds.length && canMonitor ? await Promise.all([
          getSupabase().from("offline_payment_claims").select("*").in("task_id", taskIds).order("submitted_at", { ascending: false }),
          getSupabase().from("payments").select("id,task_id,status,provider,provider_reference,amount_paise,captured_paise,provider_payload,captured_at,created_at")
            .in("task_id", taskIds).eq("status", "captured"),
        ]) : [{ data: [], error: null }, { data: [], error: null }];
        if (reviews.error) throw reviews.error;
        if (recorded.error) throw recorded.error;
        if (!live) return;
        const value = config.data as Settings;
        setSettings(value);
        setForm({ is_active: value.is_active, instructions: value.instructions, payment_link: value.payment_link || "", upi_vpa: value.upi_vpa || "", upi_payee: value.upi_payee || "", upi_qr_path: value.upi_qr_path || "" });
        setQrFile(null); setUploadedQr(null); setQrFileKey(key => key + 1);
        setClaims((reviews.data || []) as Claim[]);
        setTasks((eligible.data || []) as Task[]);
        setPayments((recorded.data || []) as Payment[]);
      } catch (cause) { if (live) setError(errorText(cause)); }
      finally { if (live) setLoading(false); }
    })();
    return () => { live = false; };
  }, [adminId, canMonitor, revision, reload]);

  useEffect(() => {
    let live = true;
    setQr("");
    if (form.upi_vpa.trim() && form.upi_payee.trim()) {
      const uri = `upi://pay?${new URLSearchParams({ pa: form.upi_vpa.trim(), pn: form.upi_payee.trim(), cu: "INR" })}`;
      void QRCode.toDataURL(uri, { errorCorrectionLevel: "M", margin: 2, width: 240 })
        .then(value => { if (live) setQr(value); })
        .catch(() => { if (live) setQr(""); });
    }
    return () => { live = false; };
  }, [form.upi_vpa, form.upi_payee]);

  useEffect(() => {
    let live = true;
    let objectUrl = "";
    setQrPreview(""); setQrPreviewError("");
    if (qrFile) {
      objectUrl = URL.createObjectURL(qrFile);
      setQrPreview(objectUrl);
    } else if (form.upi_qr_path) {
      void getSupabase().storage.from(companyQrBucket).download(form.upi_qr_path).then(result => {
        if (!live) return;
        if (result.error) { setQrPreviewError("Saved QR preview could not be loaded. Refresh to retry."); return; }
        objectUrl = URL.createObjectURL(result.data);
        setQrPreview(objectUrl);
      }).catch(() => { if (live) setQrPreviewError("Saved QR preview could not be loaded. Refresh to retry."); });
    }
    return () => { live = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [qrFile, form.upi_qr_path, reload]);

  function chooseQr(file: File | null) {
    if (!file) return;
    try {
      validateCompanyQr(file);
      setQrFile(file); setUploadedQr(null); setError(""); setFeedback("");
    } catch (cause) { setError(errorText(cause)); setQrFileKey(key => key + 1); }
  }

  async function saveSettings(event: React.FormEvent) {
    event.preventDefault();
    if (!settings || !canConfigure || busy) return;
    setBusy(true); setError(""); setFeedback("");
    try {
      const identity = await requireAdmin();
      if (identity.id !== adminId) throw new Error("Session changed. Sign in again.");
      if (!identity.roles.some(role => ["super_admin", "finance", "operations"].includes(role))) throw new Error("Finance or operations administrator required.");
      let qrPath = form.upi_qr_path;
      if (qrFile) {
        qrPath = uploadedQr?.file === qrFile ? uploadedQr.path : await uploadCompanyQr(adminId, qrFile);
        setUploadedQr({ file: qrFile, path: qrPath });
      }
      const result = await getSupabase().rpc("admin_save_offline_payment_settings", {
        p_is_active: form.is_active, p_instructions: form.instructions, p_payment_link: form.payment_link,
        p_upi_vpa: form.upi_vpa, p_upi_payee: form.upi_payee, p_expected_version: settings.version, p_upi_qr_path: qrPath || null,
      });
      if (result.error) throw result.error;
      if (!result.data) throw new Error("The database did not confirm the settings update.");
      setFeedback("Instructions saved. Cash remains available separately."); setReload(value => value + 1);
    } catch (cause) { setError(errorText(cause)); }
    finally { setBusy(false); }
  }

  async function recordPayment(event: React.FormEvent) {
    event.preventDefault();
    const task = tasks.find(value => value.id === taskId);
    if (!canRecord || busy || !task || task.status !== "payment_pending" || !file) return;
    const paise = task.customer_budget_paise;
    if (!Number.isSafeInteger(paise) || !paise || paise <= 0) { setError("This task has no valid payment amount."); return; }
    if (!imageTypes[file.type] || file.size <= 0 || file.size > 8 * 1024 * 1024) { setError("Choose a PNG, JPEG or WebP receipt under 8 MB."); return; }
    if (!/^[A-Za-z0-9/_-]{6,80}$/.test(reference.trim()) || proofNote.trim().length < 10) { setError("Enter a 6–80 character transfer reference using letters, numbers, /, _ or -, and a verification note."); return; }
    setBusy(true); setError(""); setFeedback("");
    try {
      const identity = await requireAdmin();
      if (identity.id !== adminId) throw new Error("Session changed. Sign in again.");
      if (!identity.roles.some(role => ["super_admin", "finance"].includes(role))) throw new Error("Finance membership is required.");
      let path = uploaded?.taskId === task.id && uploaded.file === file ? uploaded.path : "";
      if (!path) {
        path = `${task.id}/${crypto.randomUUID()}.${imageTypes[file.type]}`;
        const upload = await getSupabase().storage.from(proofBucket).upload(path, file, { contentType: file.type, upsert: false });
        if (upload.error) throw upload.error;
        path = upload.data.path;
        setUploaded({ taskId: task.id, file, path });
      }
      const result = await getSupabase().rpc("admin_record_offline_payment", {
        p_task_id: task.id, p_amount_paise: paise,
        p_payer_reference: reference.trim(), p_proof_storage_path: path, p_note: proofNote.trim(),
      });
      if (result.error) throw result.error;
      if (!result.data || result.data.id !== task.id || result.data.status !== "requested") throw new Error("The database did not confirm the payment transition. Refresh before retrying.");
      setTaskId(""); setReference(""); setProofNote(""); setFile(null); setUploaded(null); setFileKey(value => value + 1); setSelectedTaskId(task.id);
      setFeedback(`Payment recorded for ${task.task_number}. The task is now requested.`); setReload(value => value + 1);
    } catch (cause) { setError(`${errorText(cause)} The receipt upload alone does not mark the task paid. Check the task status before retrying.`); }
    finally { setBusy(false); }
  }

  const selectedTask = tasks.find(value => value.id === taskId);
  const pendingTasks = tasks.filter(task => task.status === "payment_pending");
  const monitoredTask = tasks.find(task => task.id === selectedTaskId);
  const capturedPayment = payments.find(payment => payment.task_id === selectedTaskId && payment.status === "captured" && payment.captured_paise === monitoredTask?.customer_budget_paise);
  const taskClaims = claims.filter(claim => claim.task_id === selectedTaskId);
  const linkedProof = taskClaims.find(claim => claim.payment_id === capturedPayment?.id && claim.proof_storage_path)?.proof_storage_path;

  const proofGeneration = useRef(0);
  useEffect(() => {
    ++proofGeneration.current; setProofUrl(""); setProofError(""); setOpeningProof(false);
    return () => { ++proofGeneration.current; };
  }, [selectedTaskId, linkedProof, revision, reload, adminId]);

  async function openProof() {
    if (!linkedProof || !selectedTaskId || openingProof) return;
    const generation = ++proofGeneration.current;
    setOpeningProof(true); setProofError(""); setProofUrl("");
    try {
      const identity = await requireAdmin();
      if (identity.id !== adminId) throw new Error("Session changed. Sign in again.");
      if (!linkedProof.startsWith(`${selectedTaskId}/`)) throw new Error("Receipt path does not match this task.");
      const signed = await getSupabase().storage.from(proofBucket).createSignedUrl(linkedProof, 300);
      if (signed.error) throw signed.error;
      if (!signed.data?.signedUrl) throw new Error("The receipt could not be opened.");
      if (generation === proofGeneration.current) setProofUrl(signed.data.signedUrl);
    } catch (cause) { if (generation === proofGeneration.current) setProofError(errorText(cause)); }
    finally { if (generation === proofGeneration.current) setOpeningProof(false); }
  }
  return <div className="space-y-6">
    <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm leading-6 text-amber-950">
      <strong>Manual online payment recording.</strong> Confirm the transfer in the receiving account and match its amount and reference before recording. A receipt upload or an older verified claim does not make a task paid. Only the payment RPC can capture funds and advance the task.
    </div>
    {loading && <p role="status" className="text-sm text-slate-500">Loading offline payment workspace…</p>}
    {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</p>}
    {feedback && <p role="status" className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">{feedback}</p>}
    {!loading && <>
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
        <div className="mb-6"><h2 className="text-xl font-semibold">Company UPI & payment instructions</h2><p className="mt-1 text-sm text-slate-500">Finance and Operations sub-admins can add and publish the company UPI ID or receiving QR here. Get Help customers see these details on their task payment screen. Uploading does not confirm a payment.</p></div>
        {!settings ? <p className="text-sm text-slate-600">Settings are unavailable. Apply the proposed migration, then refresh.</p> : <form onSubmit={saveSettings} className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_260px]">
          <div className="grid gap-4 md:grid-cols-2">
            <label className="md:col-span-2 text-sm font-medium">Customer instructions<textarea className={input} rows={3} maxLength={2000} required={form.is_active} disabled={!canConfigure || busy} value={form.instructions} onChange={event => setForm({ ...form, instructions: event.target.value })} placeholder="Explain how to pay and send proof for manual review."/></label>
            <label className="text-sm font-medium">HTTPS payment link<input className={input} type="url" pattern="https://.*" maxLength={500} disabled={!canConfigure || busy} value={form.payment_link} onChange={event => setForm({ ...form, payment_link: event.target.value })} placeholder="https://payments.example.com/..."/></label>
            <label className="text-sm font-medium">UPI ID (VPA)<input className={input} maxLength={100} disabled={!canConfigure || busy} value={form.upi_vpa} onChange={event => setForm({ ...form, upi_vpa: event.target.value })} placeholder="merchant@bank"/></label>
            <label className="text-sm font-medium">UPI payee name<input className={input} maxLength={100} disabled={!canConfigure || busy} value={form.upi_payee} onChange={event => setForm({ ...form, upi_payee: event.target.value })} placeholder="Taskro"/></label>
            <label className="text-sm font-medium md:col-span-2">Company receiving UPI QR image (optional)<input key={qrFileKey} className={input} type="file" accept="image/png,image/jpeg,image/webp" disabled={!canConfigure || busy} onChange={event => chooseQr(event.target.files?.[0] || null)}/><span className="mt-1 block text-xs font-normal text-slate-500">PNG, JPEG or WebP, maximum 5 MB. Verify this QR and any UPI ID belong to the company receiving account. Save instructions to publish changes.</span></label>
            {(qrFile || form.upi_qr_path) && <div className="md:col-span-2"><button type="button" className={button} disabled={!canConfigure || busy} onClick={() => { setQrFile(null); setUploadedQr(null); setForm({ ...form, upi_qr_path: "" }); setQrFileKey(key => key + 1); }}>Remove uploaded QR</button><span className="ml-3 text-xs text-slate-500">Removal takes effect when saved; generated QR remains available.</span></div>}
            <label className="flex items-center gap-3 text-sm font-medium"><input type="checkbox" checked={form.is_active} disabled={!canConfigure || busy} onChange={event => setForm({ ...form, is_active: event.target.checked })}/>Publish offline instructions</label>
            <div className="flex flex-wrap items-center gap-3 md:col-span-2"><button className={button} disabled={!canConfigure || busy}>{busy ? "Saving…" : "Save instructions"}</button><span className="text-xs text-slate-500">{settings.is_active ? "Published" : "Unpublished"} · Version {settings.version}</span></div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-center">
            <p className="text-sm font-semibold">UPI QR preview</p>
            {qrFile || form.upi_qr_path ? <>
              {qrPreview && !qrPreviewError && <img src={qrPreview} width={240} height={240} alt="Company receiving UPI QR" className="mx-auto mt-4 rounded-xl bg-white object-contain" onError={() => setQrPreviewError("The QR image could not be displayed. Choose a valid image or refresh.")}/>}
              {qrPreviewError && <p role="alert" className="mt-4 text-sm text-red-800">{qrPreviewError}</p>}
              <p className="mt-4 text-xs text-slate-500">{qrFile ? "Selected image · Save to apply" : "Saved company QR"} · Check the receiving account and amount before publishing.</p>
            </> : <>
              {qr ? <img src={qr} width={240} height={240} alt={`UPI QR for ${form.upi_vpa}`} className="mx-auto mt-4 rounded-xl"/> : <p className="mt-8 text-sm text-slate-500">Upload a company QR or enter a UPI ID and payee name.</p>}
              <p className="mt-4 break-all text-xs text-slate-500">{form.upi_vpa || "No UPI ID"} · No amount embedded in generated QR</p>
            </>}
            {form.payment_link && /^https:\/\//i.test(form.payment_link) && <a className="mt-3 inline-block break-all text-xs font-semibold text-green-700 underline" href={form.payment_link} target="_blank" rel="noopener noreferrer">Preview payment link</a>}
          </div>
        </form>}
      </section>
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
        <h2 className="text-xl font-semibold">Record a received payment</h2><p className="mt-1 text-sm text-slate-500">Finance admins can record an online task awaiting payment. The amount is fixed to the task budget. Verify the transfer independently before submitting.</p>
        {canRecord ? <form onSubmit={recordPayment} className="mt-5 grid gap-4 md:grid-cols-2">
          <label className="text-sm font-medium md:col-span-2">Task<select className={input} required disabled={busy} value={taskId} onChange={event => { setTaskId(event.target.value); setUploaded(null); }}><option value="">Select an online task awaiting payment</option>{pendingTasks.map(task => <option key={task.id} value={task.id}>{task.task_number} · {task.title}{task.customer_budget_paise ? ` · ${money(task.customer_budget_paise)}` : ""}</option>)}</select></label>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm"><span className="text-slate-500">Required amount</span><strong className="mt-1 block text-lg">{selectedTask?.customer_budget_paise ? money(selectedTask.customer_budget_paise) : "Select a task"}</strong></div>
          <label className="text-sm font-medium">Transfer reference / UTR<input className={input} required minLength={6} maxLength={80} pattern="[A-Za-z0-9/_-]{6,80}" title="6–80 letters, numbers, slash, underscore or hyphen" disabled={busy} value={reference} onChange={event => setReference(event.target.value)}/></label>
          <label className="text-sm font-medium md:col-span-2">Receipt image<input key={fileKey} className={input} type="file" accept="image/png,image/jpeg,image/webp" required disabled={busy} onChange={event => { setFile(event.target.files?.[0] || null); setUploaded(null); }}/><span className="mt-1 block text-xs font-normal text-slate-500">PNG, JPEG or WebP, maximum 8 MB. The image is stored privately.</span></label>
          <label className="text-sm font-medium md:col-span-2">Verification note<textarea className={input} required minLength={10} maxLength={2000} rows={3} disabled={busy} value={proofNote} onChange={event => setProofNote(event.target.value)} placeholder="Record the receiving account, transfer time and checks performed."/></label>
          <div className="md:col-span-2"><button className={button} disabled={busy || !selectedTask || !file}>{busy ? "Uploading and recording…" : "Record received payment"}</button></div>
        </form> : <p className="mt-4 text-sm text-slate-500">Finance membership is required to record payments.</p>}
      </section>
      {canMonitor && <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
        <h2 className="text-xl font-semibold">Online payment monitor</h2><p className="mt-1 text-sm text-slate-500">Recent 100 online tasks. Paid means a captured payment record is visible and the task has advanced from payment pending.</p>
        {!tasks.length ? <p className="mt-5 text-sm text-slate-500">No online tasks are visible.</p> : <div className="mt-5 max-h-96 space-y-2 overflow-y-auto">{tasks.map(task => { const captured = payments.some(payment => payment.task_id === task.id && payment.status === "captured" && payment.captured_paise === task.customer_budget_paise); const paid = captured && task.status !== "payment_pending"; return <button key={task.id} type="button" onClick={() => { setSelectedTaskId(task.id); setProofUrl(""); setProofError(""); }} className={`w-full rounded-xl border p-4 text-left text-sm ${selectedTaskId === task.id ? "border-green-700 bg-green-50" : "border-slate-200 hover:bg-slate-50"}`}><span className="font-semibold">{task.task_number} · {task.title}</span><span className={`ml-3 rounded-full px-2 py-1 text-xs ${paid ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-900"}`}>{paid ? "Paid" : task.status === "payment_pending" ? "Pending" : "Payment unconfirmed"}</span><span className="mt-2 block text-xs text-slate-500">{task.customer_budget_paise ? money(task.customer_budget_paise) : "Amount unavailable"} · Task: {task.status}</span></button>; })}</div>}
        {monitoredTask && <div className="mt-5 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-5 text-sm">
          <p><strong>Task:</strong> {monitoredTask.task_number} · {monitoredTask.id}</p>
          <p><strong>Payment:</strong> {capturedPayment && monitoredTask.status !== "payment_pending" ? `Captured ${money(capturedPayment.captured_paise)} on ${new Date(capturedPayment.captured_at || capturedPayment.created_at).toLocaleString("en-IN")}` : "No confirmed captured payment visible"}</p>
          {capturedPayment && <p><strong>Payment audit:</strong> {capturedPayment.id} · {capturedPayment.provider} · reference {capturedPayment.provider_reference || "none"} · recorded by {String(capturedPayment.provider_payload?.recorded_by || "unknown")}</p>}
          {taskClaims.map(claim => <div key={claim.id} className="border-t border-slate-200 pt-3"><p><strong>Claim:</strong> {claim.payer_reference} · {claim.status} · {money(claim.amount_paise)}</p><p className="mt-1"><strong>Submitted:</strong> {new Date(claim.submitted_at).toLocaleString("en-IN")} by {claim.submitted_by}</p>{claim.reviewed_at && <p className="mt-1"><strong>Reviewed:</strong> {new Date(claim.reviewed_at).toLocaleString("en-IN")} by {claim.reviewed_by || "unknown"}</p>}<p className="mt-1"><strong>Evidence:</strong> {claim.proof_note}</p>{claim.review_note && <p className="mt-1"><strong>Review note:</strong> {claim.review_note}</p>}</div>)}
          {linkedProof ? <div><button type="button" className={button} disabled={openingProof} onClick={() => void openProof()}>{openingProof ? "Opening…" : "Preview private receipt"}</button>{proofUrl && <div className="mt-3"><a className="font-semibold text-green-700 underline" href={proofUrl} target="_blank" rel="noopener noreferrer">Open receipt (5-minute link)</a><img src={proofUrl} alt={`Receipt for task ${monitoredTask.task_number}`} className="mt-3 max-h-96 max-w-full rounded-xl border border-slate-200 object-contain"/></div>}</div> : <p className="text-slate-500">No linked receipt path is visible for this task.</p>}
          {proofError && <p role="alert" className="text-red-700">{proofError}</p>}
        </div>}
      </section>}
    </>}
  </div>;
}

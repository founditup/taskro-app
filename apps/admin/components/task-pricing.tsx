import { useEffect, useRef, useState } from "react";
import { approveTask, canPrice, loadReview, PricingChanged, savePricing, type PricingEntry } from "@/lib/task-pricing";
import type { Row } from "@/lib/live-data";

const field = "mt-1 block w-full rounded-lg border p-2 text-sm";
const button = "rounded-lg bg-green-800 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50";
const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });
const entryLabels = { offer: "Price offered", question: "Question", answer: "Answer", accept: "Price accepted", reject: "Price rejected" };

export function TaskPricing({ adminId, task, onBusyChange, onReviewed, onSaved, canApprove = false }: { canApprove?: boolean; adminId: string; task: Row; onBusyChange: (busy: boolean) => void; onReviewed: (task: Row) => void; onSaved: (notice: string) => void }) {
  const taskId = String(task.id);
  const upiNeedsAcceptedPrice = task.payment_method === "online" && (task.pricing_status !== "accepted" || !Number.isSafeInteger(Number(task.customer_budget_paise)) || Number(task.customer_budget_paise) <= 0);
  const [history, setHistory] = useState<PricingEntry[] | null>(null);
  const [retry, setRetry] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [price, setPrice] = useState("");
  const [note, setNote] = useState("");
  const [ask, setAsk] = useState(false);
  const [saving, setSaving] = useState(false);
  const mounted = useRef(false);

  useEffect(() => {
    let active = true;
    mounted.current = true;
    setError("");
    async function load() {
      const { task: current, entries } = await loadReview(taskId);
      if (active) {
        onReviewed(current);
        setHistory(entries);
        const lastPrice = entries.find(entry => entry.kind === "offer")?.amount_paise;
        setPrice(lastPrice == null ? "" : (lastPrice / 100).toFixed(2));
      }
    }
    load().catch(cause => { if (active) setError(cause.message); });
    return () => { active = false; mounted.current = false; };
  }, [taskId, retry, onReviewed]);

  const customerQuestion = history?.[0]?.kind === "question" && history[0].actor_id === task.customer_id;
  const editable = canPrice(String(task.status), String(task.pricing_status)) && !(Date.parse(String(task.expires_at)) <= Date.now());
  async function submit() {
    if (saving) return;
    setSaving(true);
    onBusyChange(true);
    setError("");
    try {
      await savePricing(adminId, taskId, Number(task.version), ask ? null : price, note, task.payment_method === "cash");
      if (mounted.current) onSaved(ask ? "Question sent." : "Price issued.");
    } catch (cause) {
      if (!mounted.current) return;
      if (cause instanceof PricingChanged) {
        setNotice(cause.message);
        setHistory(null);
        setRetry(value => value + 1);
        return;
      }
      setError(cause instanceof Error ? cause.message : "Could not save the pricing update.");
    } finally { setSaving(false); onBusyChange(false); }
  }

  async function approve() {
    if (saving) return;
    setSaving(true);
    onBusyChange(true);
    setError("");
    try {
      const updated = await approveTask(adminId, taskId, Number(task.version));
      if (mounted.current) { onReviewed(updated); onSaved("Task approved and available to TaskHeroes."); }
    } catch (cause) {
      if (!mounted.current) return;
      if (cause instanceof PricingChanged) { setNotice(cause.message); setHistory(null); setRetry(value => value + 1); }
      else setError(cause instanceof Error ? cause.message : "Could not approve this task.");
    } finally { setSaving(false); onBusyChange(false); }
  }

  return <section className="my-6 space-y-4 rounded-xl border p-4">
    <h3 className="font-semibold">Task approval</h3>
    <p className="text-sm text-slate-600">Review the task brief and locations, then approve it for TaskHeroes. Payment is collected after the work.</p>
    {task.approval_status === "approved" ? <p role="status" className="text-sm font-semibold text-green-800">{task.status === "payment_pending" ? "Approved · customer UPI payment pending" : "Approved · visible to TaskHeroes while available"}</p> : canApprove && task.status === "draft" && (task.approval_requested_at || ["pending", "question", "offered", "rejected", "accepted"].includes(String(task.pricing_status))) && <button className={button} disabled={saving || !history || task.approval_status === "rejected" || upiNeedsAcceptedPrice} onClick={() => void approve()}>{saving ? "Saving…" : "Approve task"}</button>}
    <h4 className="font-semibold">{task.payment_method === "online" ? "Confirm price before UPI payment" : "Price discussion (optional)"}</h4>
    {upiNeedsAcceptedPrice && <p className="text-sm text-slate-600">Offer a price and wait for the customer to accept it. Approval then opens the company UPI payment details in Get Help. TaskHeroes receive the request after Finance records the received payment.</p>}
    {notice && <p role="status" className="text-sm text-amber-800">{notice}</p>}
    {error && <p role="alert" className="text-red-700">{error}</p>}
    {!history && (error ? <button className={button} onClick={() => setRetry(n => n + 1)}>Retry loading pricing history</button> : <p role="status">Loading pricing history…</p>)}
    {history && <>
      {!editable && <p className="text-sm">Pricing closed · {Date.parse(String(task.expires_at)) <= Date.now() ? "expired" : String(task.pricing_status)}</p>}
      {!history.length && <p>No pricing entries yet.</p>}
      {customerQuestion && <p className="rounded-lg bg-green-50 p-3 text-sm"><strong>Customer asks</strong><br/>{history[0].message}</p>}
      {task.pricing_status === "question" && <p className="text-sm">Waiting for the customer to answer<br/>{history[0]?.message}</p>}
      {task.pricing_status === "rejected" && <p className="text-sm">The customer declined the last price. You can send a revised offer.<br/>{history[0]?.message}</p>}
      <details><summary className="cursor-pointer font-medium">Pricing history ({history.length})</summary><ol className="space-y-2">{history.map(entry => <li key={entry.id} className="border-b pb-2 text-sm">
        <strong>{entry.actor_id === task.customer_id ? "Customer" : "Admin"} · {entryLabels[entry.kind]}</strong> <time className="text-xs text-slate-500" dateTime={entry.created_at}>{new Date(entry.created_at).toLocaleString("en-IN")}</time>
        {entry.amount_paise != null && <span> · {money.format(entry.amount_paise / 100)}</span>}
        {entry.message && <p className="whitespace-pre-wrap break-words">{entry.message}</p>}
      </li>)}</ol></details>
      {history[0]?.kind === "answer" && <p className="rounded-lg bg-green-50 p-3 text-sm"><strong>Customer answered</strong><br/>{history[0].message}</p>}
      {history[0]?.kind === "offer" && history[0].amount_paise != null && <p>Current offer · {money.format(history[0].amount_paise / 100)}</p>}
      {editable && <form className="space-y-3" onSubmit={e => { e.preventDefault(); void submit(); }}>
        <label className="block">Action<select className={field} disabled={saving} value={ask ? "question" : "offer"} onChange={e => setAsk(e.target.value === "question")}>
          <option value="offer">{customerQuestion ? "Answer with a price offer" : "Issue price"}</option>
          <option value="question">Ask customer a question</option>
        </select></label>
        {!ask && <label className="block">Customer price (₹)<input required inputMode="decimal" className={field} disabled={saving} value={price} onChange={e => setPrice(e.target.value)}/></label>}
        <label className="block">{ask ? "Question" : customerQuestion ? "Answer to customer" : "Message (optional)"}<textarea required={ask || customerQuestion} maxLength={2000} className={field} disabled={saving} value={note} onChange={e => setNote(e.target.value)}/></label>
        <button disabled={saving || ((ask || customerQuestion) && !note.trim())} className={button}>{saving ? "Sending…" : ask ? "Send question" : "Send price offer"}</button>
      </form>}
    </>}
  </section>;
}

import { getSupabase, requireAdmin } from "./supabase";

export type PricingEntry = {
  id: number;
  actor_id: string;
  kind: "offer" | "question" | "answer" | "accept" | "reject";
  amount_paise: number | null;
  message: string | null;
  created_at: string;
};

export function canReview(roles: string[]) {
  return roles.some(role => ["operations", "finance", "super_admin"].includes(role));
}

export const reviewStates = ["pending", "offered", "question", "rejected"];

export function canPrice(taskStatus: string, pricingStatus: string) {
  return taskStatus === "draft" && reviewStates.includes(pricingStatus);
}

export const pricingQueues = {
  all: { label: "All tasks", states: [] },
  admin: { label: "Needs admin approval", states: ["pending", "rejected"] },
  customer: { label: "Awaiting customer", states: ["offered", "question"] },
};

export class PricingChanged extends Error {}

export async function loadReview(taskId: string) {
  const result = await getSupabase().from("tasks")
    .select("id,status,pricing_status,approval_status,approval_requested_at,version,expires_at,customer_budget_paise,customer_id,payment_method,task_pricing_entries(id,actor_id,kind,message,amount_paise,created_at)")
    .eq("id", taskId)
    .order("id", { referencedTable: "task_pricing_entries", ascending: false }).single();
  if (result.error) throw new Error(result.error.message);
  const { task_pricing_entries, ...task } = result.data;
  return { task, entries: task_pricing_entries as PricingEntry[] };
}

export function parsePrice(value: string) {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(value.trim());
  if (!match) throw new Error("Enter a rupee amount with up to two decimal places.");
  const paise = Number(match[1]) * 100 + Number((match[2] || "").padEnd(2, "0"));
  if (!Number.isSafeInteger(paise) || paise <= 0) throw new Error("Enter a positive price within range.");
  return paise;
}

export async function savePricing(adminId: string, taskId: string, version: number, price: string | null, message: string, cash: boolean) {
  const amount = price === null ? null : parsePrice(price);
  const note = message.trim();
  if (amount === null && !note) throw new Error("Enter a question.");
  if (note.length > 2000) throw new Error("Keep the message within 2,000 characters.");
  if (cash && amount !== null && amount < 5000) throw new Error("Cash prices start at ₹50.");
  const identity = await requireAdmin();
  if (identity.id !== adminId || !canReview(identity.roles)) throw new Error("Pricing administrator access required.");
  const db = getSupabase();
  const result = await db.rpc("admin_price_task", {
    p_task_id: taskId, p_expected_version: version, p_amount_paise: amount, p_message: note || null,
  });
  if (result.error?.code === "40001" || (result.error?.code === "22023" && result.error.message === "Task unavailable for pricing")) {
    throw new PricingChanged("The task changed. Review the refreshed price and conversation before sending.");
  }
  if (result.error) throw new Error(result.error.message);
  if (result.data?.id !== taskId) throw new Error("The database did not confirm the pricing update.");
}

export async function approveTask(adminId: string, taskId: string, version: number) {
  const identity = await requireAdmin();
  if (identity.id !== adminId || !identity.roles.some(role => ["operations", "super_admin"].includes(role))) throw new Error("Operations administrator access required.");
  const result = await getSupabase().rpc("admin_approve_task", {
    p_task_id: taskId, p_expected_version: version, p_message: null,
  });
  if (result.error?.code === "40001") throw new PricingChanged("This task changed. Review its latest details before approving.");
  if (result.error) throw new Error(result.error.message);
  if (result.data?.id !== taskId) throw new Error("The database did not confirm approval.");
  return result.data;
}

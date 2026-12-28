"use client";
import { DemoRequests } from './demo-requests';

import { useCallback, useEffect, useRef, useState } from "react";
import { Eye, EyeOff, ArrowLeft, ArrowRight, BriefcaseBusiness, ClipboardList, CreditCard, Headphones, Images, LayoutDashboard, LogOut, Menu, PanelLeftClose, PanelLeftOpen, RefreshCw, Search, ShieldCheck, UsersRound, Wallet, ReceiptText, Store, Tags, SlidersHorizontal, ArrowDownLeft, ArrowUpRight, Coins, X, Zap } from "lucide-react";
import { getSupabase, normalizeEmail, requireAdmin } from "@/lib/supabase";
import { datasets, taskTransitions, type Dataset, type Row } from "@/lib/live-data";
import { canReview, pricingQueues } from "@/lib/task-pricing";
import { TaskPricing } from "@/components/task-pricing";
import { OfflinePayments } from "@/components/offline-payments";
import { ContentStudio } from "@/components/content-studio";
import { InstructionDetails, TaskBriefMedia } from "@/components/task-brief";
import { AdminHeroWorkNotes } from "@/components/hero-work-notes";
import { TaskLocations } from "@/components/mappls-admin-map";
import { AdminAuthShell } from "@/components/admin-auth-shell";
import { adminRecoveryRedirect } from "@/lib/recovery";

type Admin = Awaited<ReturnType<typeof requireAdmin>>;
type Result = { rows: Row[]; count: number; error?: string };
const pageSize = 25;
const navigation = [
  { label: "MARKETPLACE", tables: ["overview", "tasks", "profiles", "hero_profiles", "service_provider_profiles", "categories", "content_studio"] },
  { label: "CUSTOMER CARE", tables: ["support_tickets"] },
  { label: "FINANCE", tables: ["offline_payments", "payments", "refunds", "payouts", "wallets", "wallet_ledger", "wallet_balances", "task_expenses", "price_quotes", "pricing_rules"] },
];
const navIcons: Record<string, typeof LayoutDashboard> = { overview: LayoutDashboard, tasks: ClipboardList, profiles: UsersRound, hero_profiles: ShieldCheck, support_tickets: Headphones, payments: CreditCard, offline_payments: CreditCard, content_studio: Images, service_provider_profiles: Store, categories: Tags, refunds: ArrowDownLeft, payouts: ArrowUpRight, wallets: Wallet, wallet_ledger: ReceiptText, wallet_balances: Coins, task_expenses: ReceiptText, price_quotes: Tags, pricing_rules: SlidersHorizontal };
const button = "inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50";
function format(value: unknown, key = ""): string {
  if (value == null) return "—";
  if (key.endsWith("_paise")) return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(Number(value) / 100);
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "object") {
    if (!Array.isArray(value) && "en" in value) return String((value as Row).en);
    return JSON.stringify(value);
  }
  if (key.endsWith("_at") || key === "valid_from" || key === "valid_until") return new Date(String(value)).toLocaleString("en-IN");
  return String(value);
}
function message(error: unknown) { return typeof error === "object" && error !== null && "message" in error && typeof error.message === "string" ? error.message : "Request failed. Please retry."; }
function Notice({ children }: { children: React.ReactNode }) { return <div role="status" className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-6 text-slate-600">{children}</div>; }

export function AdminDashboard() {
  const [admin, setAdmin] = useState<Admin | null>(null);
  const [checking, setChecking] = useState(true);
  const [authError, setAuthError] = useState("");
  const [signedIn, setSignedIn] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [authView, setAuthView] = useState<"login" | "forgot">("login");
  const [recoveryRequested, setRecoveryRequested] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [authNotice, setAuthNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [section, setSection] = useState("tasks");
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("section") === "offline_payments") setSection("offline_payments");
  }, []);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  useEffect(() => {
    try { setSidebarCollapsed(window.localStorage.getItem("taskro-admin-sidebar") === "collapsed"); } catch { /* Layout remains usable when storage is unavailable. */ }
  }, []);
  function toggleSidebar() {
    setSidebarCollapsed(previous => {
      const next = !previous;
      try { window.localStorage.setItem("taskro-admin-sidebar", next ? "collapsed" : "expanded"); } catch { /* Keep the current session's preference. */ }
      return next;
    });
  }
  const [revision, setRevision] = useState(0);
  const authGeneration = useRef(0);
  const verify = useCallback(async () => {
    const generation = ++authGeneration.current;
    setChecking(true); setAdmin(null); setAuthError("");
    try {
      const db = getSupabase();
      const { data, error } = await db.auth.getSession();
      if (error) throw error;
      if (generation !== authGeneration.current) return;
      setSignedIn(Boolean(data.session));
      if (data.session) {
        const identity = await requireAdmin();
        if (generation === authGeneration.current) setAdmin(identity);
      }
    } catch (error) {
      if (generation === authGeneration.current) setAuthError(message(error));
    } finally {
      if (generation === authGeneration.current) setChecking(false);
    }
  }, []);
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("recovery") === "1") setRecoveryRequested(true);
    let unsubscribe = () => {};
    try {
      const { data } = getSupabase().auth.onAuthStateChange(event => {
        if (event === "PASSWORD_RECOVERY") setRecoveryRequested(true);
        // Run database verification outside the auth callback's lock.
        setTimeout(() => void verify(), 0);
      });
      unsubscribe = () => data.subscription.unsubscribe();
    } catch { /* Configuration error is displayed by verify. */ }
    void verify();
    return () => { ++authGeneration.current; unsubscribe(); };
  }, [verify]);
  async function login(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setAuthError(""); setAuthNotice("");
    try {
      const { error } = await getSupabase().auth.signInWithPassword({ email: normalizeEmail(email), password });
      if (error) throw error;
      setPassword("");
    } catch (error) { setAuthError(message(error)); }
    finally { setBusy(false); }
  }
  async function requestReset(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setAuthError(""); setAuthNotice("");
    try {
      const redirectTo = adminRecoveryRedirect(window.location.origin);
      const { error } = await getSupabase().auth.resetPasswordForEmail(normalizeEmail(email), { redirectTo });
      if (error) throw error;
      setAuthNotice("If this email belongs to an account, a reset link will arrive shortly. Check spam as well.");
    } catch (cause) { setAuthError(message(cause)); }
    finally { setBusy(false); }
  }
  async function completeRecovery(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setAuthError(""); setAuthNotice("");
    try {
      if (!admin) throw new Error("A verified admin session is required. Request a new reset link.");
      if (newPassword.length < 12) throw new Error("Use at least 12 characters for the new password.");
      if (newPassword !== confirmPassword) throw new Error("The passwords do not match.");
      const identity = await requireAdmin();
      if (identity.id !== admin.id) throw new Error("Session changed. Request a new reset link.");
      const { error } = await getSupabase().auth.updateUser({ password: newPassword });
      if (error) throw error;
      setNewPassword(""); setConfirmPassword("");
      const signOut = await getSupabase().auth.signOut();
      if (signOut.error) throw signOut.error;
      ++authGeneration.current; setAdmin(null); setSignedIn(false); setRecoveryRequested(false); setAuthView("login");
      window.history.replaceState(null, "", window.location.pathname);
      setAuthNotice("Password updated. Sign in with your new password.");
    } catch (cause) { setAuthError(message(cause)); }
    finally { setBusy(false); }
  }
  async function logout() {
    setBusy(true);
    try {
      const { error } = await getSupabase().auth.signOut();
      if (error) throw error;
      ++authGeneration.current; setAdmin(null); setSignedIn(false); setAuthError(""); setRecoveryRequested(false); setAuthView("login"); setNewPassword(""); setConfirmPassword(""); setSection("tasks");
      window.history.replaceState(null, "", window.location.pathname);
    } catch (error) { setAuthError(message(error)); }
    finally { setBusy(false); }
  }
  if (!admin || recoveryRequested) return <AdminAuthShell view={recoveryRequested ? "recovery" : authView}>
      {authNotice && <p role="status" className="mt-5 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-800">{authNotice}</p>}
      {checking ? <div className="mt-8"><Notice>Verifying your session and admin access…</Notice></div> : recoveryRequested && admin ? <form onSubmit={completeRecovery} className="mt-8 space-y-5">
        <div><h2 className="text-lg font-semibold">Set a new admin password</h2><p className="mt-2 text-sm text-slate-500">Recovery link accepted for {admin.name}. Your active admin membership was verified.</p></div>
        <label className="block text-sm font-medium">New password<input required minLength={12} type="password" autoComplete="new-password" value={newPassword} onChange={event => setNewPassword(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 p-3"/></label>
        <label className="block text-sm font-medium">Confirm new password<input required minLength={12} type="password" autoComplete="new-password" value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 p-3"/></label>
        {authError && <p role="alert" className="text-sm text-red-700">{authError}</p>}
        <button disabled={busy} className="w-full rounded-xl bg-[#306D38] p-3 font-semibold text-white disabled:opacity-50">{busy ? "Updating…" : "Update password"}</button>
        <button type="button" disabled={busy} className="text-sm font-medium text-green-700 underline" onClick={() => void logout()}>Cancel and sign out</button>
      </form> : signedIn ? <div className="mt-8 space-y-4"><Notice>{authError || "Admin access unavailable. If this was a recovery link, it may have expired or this account has no active admin membership."}</Notice><button className={button} onClick={() => void verify()}>Retry verification</button><button disabled={busy} className={button} onClick={() => void logout()}>Sign out</button></div> : authView === "forgot" || recoveryRequested ? <form onSubmit={requestReset} className="mt-8 space-y-5">
        <div><h2 className="text-lg font-semibold">Reset your password</h2><p className="mt-2 text-sm text-slate-500">Enter your admin email. The reset link returns to this admin app.</p></div>
        <label className="block text-sm font-medium">Email address<input required type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="you@example.com" className="mt-2 w-full rounded-xl border border-slate-200 p-3"/></label>
        {authError && <p role="alert" className="text-sm text-red-700">{authError}</p>}
        <button disabled={busy} className="w-full rounded-xl bg-[#306D38] p-3 font-semibold text-white disabled:opacity-50">{busy ? "Requesting…" : "Email reset link"}</button>
        <button type="button" className="text-sm font-medium text-green-700 underline" onClick={() => { setAuthView("login"); setRecoveryRequested(false); setAuthError(""); window.history.replaceState(null, "", window.location.pathname); }}>Back to sign in</button>
      </form> : <form onSubmit={login} className="mt-8 space-y-5">
        <label className="block text-sm font-medium">Email address<input required type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="you@example.com" className="mt-2 w-full rounded-xl border border-slate-200 p-3"/></label>
        <div><label htmlFor="admin-password" className="block text-sm font-medium">Password</label><div className="control-auth-password"><input id="admin-password" required type={showPassword ? "text" : "password"} autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} placeholder="Enter your password" className="mt-2 w-full rounded-xl border border-slate-200 p-3"/><button type="button" aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} onClick={() => setShowPassword(value => !value)}>{showPassword ? <EyeOff size={19}/> : <Eye size={19}/>}</button></div></div>
        {authError && <p role="alert" className="text-sm text-red-700">{authError}</p>}
        <button disabled={busy} className="w-full rounded-xl bg-[#306D38] p-3 font-semibold text-white hover:bg-[#10502f] disabled:opacity-50">{busy ? "Signing in…" : <>Sign in to control <ArrowRight size={17}/></>}</button>
        <button type="button" className="text-sm font-medium text-green-700 underline" onClick={() => { setAuthView("forgot"); setAuthError(""); setAuthNotice(""); }}>Forgot password?</button>
      </form>}
  </AdminAuthShell>;
  const dataset = datasets.find(item => item.table === section);
  return <div data-sidebar-collapsed={sidebarCollapsed} className="admin-shell min-h-screen bg-[#FAFBF7] lg:flex">
    <aside className="admin-sidebar lg:fixed lg:inset-y-0 lg:w-64">
      <div className="sidebar-brand flex items-center gap-3"><span className="sidebar-mark"><Zap size={23}/></span><span className="sidebar-wordmark text-2xl font-bold tracking-tight">taskro<span className="text-[#CBFF00]">.</span></span><span className="sidebar-admin-label ml-auto text-[9px] font-bold tracking-[.18em] text-white/50">ADMIN</span><button className="ml-2 rounded-lg border border-white/20 p-2 lg:hidden" aria-label={mobileMenu ? "Close menu" : "Open menu"} aria-expanded={mobileMenu} aria-controls="admin-sidebar-navigation" onClick={() => setMobileMenu(value => !value)}>{mobileMenu ? <X size={19}/> : <Menu size={19}/>}</button></div>
      <div className="sidebar-desktop-toggle"><button onClick={toggleSidebar} aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"} title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"} aria-expanded={!sidebarCollapsed} aria-controls="admin-sidebar-navigation">{sidebarCollapsed ? <PanelLeftOpen size={19}/> : <PanelLeftClose size={19}/>}<span>Collapse sidebar</span></button></div>
      <nav id="admin-sidebar-navigation" aria-label="Admin sections" className={`${mobileMenu ? "block" : "hidden"} sidebar-navigation space-y-5 lg:block`}>{navigation.map(group => <div key={group.label}><p className="sidebar-group-label">{group.label}</p><div className="flex flex-wrap gap-1 lg:block lg:space-y-1">{group.tables.map(table => { const item = datasets.find(value => value.table === table); const Icon = navIcons[table] || BriefcaseBusiness; const label = table === "offline_payments" ? "Offline payments" : table === "content_studio" ? "Content studio" : item?.label || "Overview"; return <button key={table} aria-label={label} title={label} onClick={() => { setSection(table); setMobileMenu(false); }} aria-current={section === table ? "page" : undefined} className={`sidebar-link ${section === table ? "is-active" : ""}`}><Icon size={17}/><span className="sidebar-link-label">{label}</span></button>; })}</div></div>)}</nav>
      <div className="sidebar-note hidden lg:block"><ShieldCheck size={20}/><p>One marketplace.<br/><strong>Get Help + TaskHero.</strong></p><span>Access follows your admin role.</span></div>
    </aside>
    <div className="admin-workspace min-w-0 flex-1 lg:ml-64">
      <header className="admin-topbar flex flex-wrap items-center justify-between gap-4 bg-white px-6 py-5 lg:px-9"><div><p className="text-xs font-bold uppercase tracking-[.14em] text-green-800">Taskro / Control centre</p><p className="mt-1 text-sm font-semibold">{admin.name} <span className="font-normal text-slate-400">· {admin.roles.join(" · ").replaceAll("_", " ")}</span></p></div><div className="flex flex-wrap gap-3"><a className={button} href="/docs">Documentation</a><a className={button} href="/demo">Review demo requests</a><button className={button} aria-label="Refresh data" onClick={() => setRevision(value => value + 1)}><RefreshCw size={15}/><span>Refresh data</span></button><button disabled={busy} className={button} aria-label="Sign out" onClick={() => void logout()}><LogOut size={15}/><span>Sign out</span></button></div></header>
      <main className="admin-main mx-auto max-w-[1600px] space-y-7 p-5 lg:p-9">
        <div><p className="mb-2 text-[10px] font-semibold uppercase tracking-[.18em] text-green-700">Taskro control / {dataset?.label || (section === "offline_payments" ? "Offline payments" : section === "content_studio" ? "Content studio" : "Overview")}</p><h1 className="text-3xl font-semibold tracking-tight">{dataset?.label || (section === "offline_payments" ? "Offline payments" : section === "content_studio" ? "Content studio" : "Marketplace overview")}</h1><p className="mt-2 text-sm text-slate-500">Manage your marketplace, people and daily activity.</p></div>
        {authError && <p role="alert" className="text-red-700">{authError}</p>}
        {section === "tasks" && admin.roles.some(role=>role==="super_admin"||role==="operations") && <DemoRequests/>}
        {section === "offline_payments" ? <OfflinePayments key={admin.id} adminId={admin.id} roles={admin.roles} revision={revision}/> : section === "content_studio" ? <ContentStudio key={admin.id} roles={admin.roles} revision={revision}/> : dataset ? <DataPanel key={section + admin.id} dataset={dataset} admin={admin} revision={revision}/> : <Overview key={admin.id} revision={revision} onSelect={setSection}/>}
      </main>
    </div>
  </div>;
}

function CategoryEditor({ initial, onClose, onSaved }: { initial: Row | null; onClose: () => void; onSaved: () => void }) {
  const nameObject = initial?.name as Record<string, string> | undefined;
  const descriptionObject = initial?.description as Record<string, string> | undefined;
  const [slug, setSlug] = useState(String(initial?.slug || ""));
  const [name, setName] = useState(String(nameObject?.en || ""));
  const [description, setDescription] = useState(String(descriptionObject?.en || ""));
  const [active, setActive] = useState(Boolean(initial?.is_active ?? true));
  const [sortOrder, setSortOrder] = useState(String(initial?.sort_order ?? 100));
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  async function save(event: React.FormEvent) {
    event.preventDefault(); setSaving(true); setError("");
    try {
      await requireAdmin();
      const response = await getSupabase().rpc("admin_save_category", {
        p_id: initial?.id || null, p_slug: slug.trim(), p_name: name.trim(),
        p_description: description.trim(), p_active: active,
        p_requires_kyc: false, p_sort_order: Number(sortOrder),
      });
      if (response.error) throw response.error;
      if (!response.data) throw new Error("The database did not confirm the category update.");
      onSaved();
    } catch (cause) { setError(message(cause)); }
    finally { setSaving(false); }
  }
  return <form onSubmit={save} className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-card md:grid-cols-2">
    <div className="md:col-span-2"><h2 className="text-lg font-semibold">{initial ? "Edit category" : "Create or update category"}</h2><p className="mt-1 text-xs text-slate-500">Use an existing slug to update it. Changes appear in the customer catalog.</p></div>
    <label className="text-sm font-medium">Slug<input required pattern="[a-z0-9-]{2,60}" value={slug} onChange={event => setSlug(event.target.value)} className="mt-2 w-full rounded-xl border p-3" placeholder="home-cleaning"/></label>
    <label className="text-sm font-medium">Name<input required minLength={2} maxLength={100} value={name} onChange={event => setName(event.target.value)} className="mt-2 w-full rounded-xl border p-3"/></label>
    <label className="text-sm font-medium md:col-span-2">Description<input value={description} onChange={event => setDescription(event.target.value)} className="mt-2 w-full rounded-xl border p-3"/></label>
    <label className="text-sm font-medium">Sort order<input required type="number" value={sortOrder} onChange={event => setSortOrder(event.target.value)} className="mt-2 w-full rounded-xl border p-3"/></label>
    <div className="flex items-end gap-6 pb-3"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={active} onChange={event => setActive(event.target.checked)}/>Active</label><span className="text-xs text-slate-500">TaskHero identity verification is optional in every category.</span></div>
    {error && <p role="alert" className="text-sm text-red-700 md:col-span-2">{error}</p>}
    <div className="flex gap-3 md:col-span-2"><button disabled={saving} className={button}>{saving ? "Saving…" : "Save category"}</button><button type="button" disabled={saving} className={button} onClick={onClose}>Cancel</button></div>
  </form>;
}

function KycEvidence({ heroId }: { heroId: string }) {
  const [documents, setDocuments] = useState<{ id: string; kind: string; url: string | null; createdAt: string }[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const response = await getSupabase().from("support_tickets")
          .select("id,description,created_at").eq("requester_id", heroId).eq("category", "kyc")
          .order("created_at", { ascending: false }).limit(30);
        if (response.error) throw response.error;
        const files = await Promise.all((response.data || []).map(async ticket => {
          let path = ""; let kind = "Identity document";
          try {
            const payload = JSON.parse(ticket.description) as { document_type?: string; document?: { path?: string } };
            path = payload.document?.path || ""; kind = payload.document_type || kind;
          } catch { /* An older free-text KYC ticket has no viewable file. */ }
          if (!path.startsWith(`${heroId}/`)) return { id: ticket.id, kind, url: null, createdAt: ticket.created_at };
          const signed = await getSupabase().storage.from("kyc").createSignedUrl(path, 300);
          return { id: ticket.id, kind, url: signed.data?.signedUrl || null, createdAt: ticket.created_at };
        }));
        if (active) setDocuments(files);
      } catch (cause) { if (active) setError(message(cause)); }
      finally { if (active) setLoading(false); }
    })();
    return () => { active = false; };
  }, [heroId]);
  return <div className="mt-6 space-y-3 border-t border-slate-100 pt-5">
    <h3 className="font-semibold">Private KYC evidence</h3>
    {loading ? <p className="text-sm text-slate-500">Loading submitted documents…</p> : error ? <p role="alert" className="text-sm text-red-700">{error}</p> : !documents.length ? <Notice>No KYC document has been submitted. Approval is blocked by the database.</Notice> : documents.map(file => <div key={file.id} className="rounded-xl border border-slate-200 p-4"><p className="text-sm font-medium">{file.kind.replaceAll("_", " ")} · {new Date(file.createdAt).toLocaleString("en-IN")}</p>{file.url ? <a className="mt-2 inline-block text-sm font-semibold text-green-700 underline" href={file.url} target="_blank" rel="noopener noreferrer">Open private document (5-minute link)</a> : <p className="mt-2 text-sm text-red-700">Document unavailable or invalid. Do not approve.</p>}</div>)}
    <p className="text-xs text-slate-500">Check identity and document validity outside this app before approving. Taskro does not automate document verification.</p>
  </div>;
}

function Overview({ revision, onSelect }: { revision: number; onSelect: (table: string) => void }) {
  const [counts, setCounts] = useState<Record<string, { count: number | null; error?: string }>>({});
  const [recentTasks, setRecentTasks] = useState<Row[]>([]);
  const [tasksError, setTasksError] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let alive = true; setLoading(true); setCounts({}); setRecentTasks([]); setTasksError(""); setError("");
    let refreshing = false;
    const refresh = async () => {
      if (refreshing) return;
      refreshing = true;
      try {
        await requireAdmin();
        const results = await Promise.all(datasets.map(async item => {
          const result = await getSupabase().from(item.table).select("*", { count: "exact", head: true });
          return [item.table, { count: result.count, error: result.error?.message }] as const;
        }));
        const latest = await getSupabase().from("tasks").select("id,task_number,title,status,approval_status,approval_requested_at,pricing_status,customer_budget_paise,created_at").order("created_at", { ascending: false }).limit(6);
        if (alive) setCounts(Object.fromEntries(results));
        if (alive) { setRecentTasks(latest.data || []); setTasksError(latest.error?.message || ""); }
      } catch (error) { if (alive) setError(message(error)); }
      finally { refreshing = false; if (alive) setLoading(false); }
    };
    void refresh();
    const timer = window.setInterval(() => void refresh(), 10000);
    const onFocus = () => void refresh();
    window.addEventListener("focus", onFocus);
    return () => { alive = false; window.clearInterval(timer); window.removeEventListener("focus", onFocus); };
  }, [revision]);
  const highlights = [
    { table: "tasks", title: "All bookings", note: "Customer requests" },
    { table: "profiles", title: "People", note: "Registered accounts" },
    { table: "hero_profiles", title: "TaskHeroes", note: "Worker profiles" },
    { table: "support_tickets", title: "Support", note: "Customer care cases" },
  ];
  return <><section className="overview-banner">
    <div className="overview-copy"><p className="banner-eyebrow">GET HELP + TASKHERO · COIMBATORE</p><h2>Your marketplace.</h2><p className="banner-description">Bookings, people and support. Everything you need to keep the day moving.</p><button onClick={() => onSelect("tasks")} className="banner-button">Manage bookings <ArrowRight size={18}/></button></div>

    <div className="overview-strip"><span className="strip-dot"/><span>One place for bookings, people and progress.</span><button aria-label="Open content studio" onClick={() => onSelect("content_studio")}>Content studio <ArrowRight size={16}/></button></div>
  </section>
    <p className="text-xs text-slate-500">Activity updates automatically every 10 seconds.</p>
    {error && <p role="alert" className="text-red-700">{error}</p>}
    <div className="overview-metrics grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{highlights.map(item => <button key={item.table} onClick={() => onSelect(item.table)} className="overview-metric group rounded-[26px] border border-slate-200 bg-white p-6 text-left shadow-card hover:border-[#306D38]"><div className="flex items-center justify-between text-sm font-medium text-slate-500">{item.title}<ArrowRight size={16} className="group-hover:text-green-700"/></div><p className="mt-5 text-4xl font-bold tracking-tight text-[#101408]">{loading ? "…" : error || counts[item.table]?.error ? "—" : counts[item.table]?.count?.toLocaleString("en-IN") ?? "—"}</p><p className="mt-2 text-xs leading-5 text-slate-500">{loading ? "Loading live count…" : counts[item.table]?.error || (error ? "Unavailable" : item.note)}</p></button>)}</div>
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(280px,1fr)]"><section className="overflow-hidden rounded-2xl border border-slate-200 bg-white"><div className="flex items-center justify-between border-b border-slate-100 p-6"><div><h3 className="text-lg font-semibold">Latest bookings</h3><p className="mt-1 text-xs text-slate-500">Newest customer tasks visible to this account</p></div><button onClick={() => onSelect("tasks")} className="text-sm font-semibold text-green-700">View all</button></div>{loading ? <p className="p-7 text-sm text-slate-500">Loading live bookings…</p> : tasksError ? <p role="alert" className="p-7 text-sm text-red-700">{tasksError}</p> : recentTasks.length ? <div>{recentTasks.map(task => <button key={String(task.id)} onClick={() => onSelect("tasks")} className="flex w-full items-center justify-between gap-4 border-b border-slate-100 px-6 py-4 text-left last:border-0 hover:bg-[#f5faf5]"><div className="min-w-0"><p className="truncate text-sm font-semibold">{format(task.title)}</p><p className="mt-1 text-xs text-slate-500">{format(task.task_number)} · {format(task.created_at, "created_at")}</p></div><div className="shrink-0 text-right"><span className="rounded-full bg-[#e9f6ec] px-2.5 py-1 text-xs font-semibold text-[#306D38]">{format(task.approval_status === "pending" && task.approval_requested_at ? "Awaiting approval" : task.status === "draft" && task.pricing_status !== "legacy" ? task.pricing_status : task.status).replaceAll("_", " ")}</span><p className="mt-2 text-xs text-slate-500">{format(task.customer_budget_paise, "customer_budget_paise")}</p></div></button>)}</div> : <div className="p-9"><p className="font-semibold">No bookings yet</p><p className="mt-2 text-sm text-slate-500">A submitted customer booking will appear here automatically.</p></div>}</section><section className="rounded-2xl border border-slate-200 bg-white p-6"><h3 className="text-lg font-semibold">Operations shortcuts</h3><p className="mt-1 text-xs text-slate-500">Jump straight to the work that needs attention.</p><div className="mt-6 space-y-2">{[{ table: "hero_profiles", title: "Review TaskHeroes", detail: "Identity and KYC status" }, { table: "service_provider_profiles", title: "Review businesses", detail: "Marketplace listings" }, { table: "support_tickets", title: "Handle support", detail: "Tickets and resolution" }, { table: "categories", title: "Manage services", detail: "Customer-facing catalog" }].map(link => <button key={link.table} onClick={() => onSelect(link.table)} className="flex w-full items-center justify-between rounded-xl border border-slate-100 p-3.5 text-left hover:border-[#7ebd88] hover:bg-[#f5faf5]"><span><span className="block text-sm font-semibold">{link.title}</span><span className="mt-0.5 block text-xs text-slate-500">{link.detail}</span></span><ArrowRight size={16} className="text-green-700"/></button>)}</div></section></div>
    <section><div className="mb-4"><h3 className="text-lg font-semibold">All data modules</h3><p className="mt-1 text-xs text-slate-500">Bookings, accounts and operational records</p></div><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{datasets.filter(item => !highlights.some(highlight => highlight.table === item.table)).map(item => <button key={item.table} onClick={() => onSelect(item.table)} className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-4 text-left text-sm hover:border-[#7ebd88]"><span>{item.label}</span><span className="font-semibold text-[#306D38]">{loading ? "…" : error || counts[item.table]?.error ? "—" : counts[item.table]?.count?.toLocaleString("en-IN") ?? "—"}</span></button>)}</div></section>
  </>;
}

function DataPanel({ dataset, admin, revision }: { dataset: Dataset; admin: Admin; revision: number }) {
  const [result, setResult] = useState<Result | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Row | null>(null);
  const [action, setAction] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState("");
  const [success, setSuccess] = useState("");
  const [localRevision, setLocalRevision] = useState(0);
  useEffect(() => {
    if (dataset.table !== "tasks" || selected || saving) return;
    const timer = window.setInterval(() => setLocalRevision(value => value + 1), 10000);
    return () => window.clearInterval(timer);
  }, [dataset.table, selected, saving]);
  const [queue, setQueue] = useState<keyof typeof pricingQueues>(dataset.table === "tasks" && canReview(admin.roles) ? "admin" : "all");
  const refreshOnClose = useRef(false);
  const closeInspection = () => {
    if (saving) return;
    setSelected(null);
    if (refreshOnClose.current) {
      refreshOnClose.current = false;
      setLocalRevision(value => value + 1);
    }
  };
  const updateReviewedTask = useCallback((current: Row) => {
    refreshOnClose.current = true;
    setSelected(previous => previous?.id === current.id ? { ...previous, ...current } : previous);
  }, []);
  const [catalogEdit, setCatalogEdit] = useState<Row | null | undefined>(undefined);
  const mutationGeneration = useRef(0);
  useEffect(() => () => { ++mutationGeneration.current; }, []);
  useEffect(() => {
    let alive = true; setLoading(true); setResult(null); setSelected(null);
    void (async () => {
      try {
        await requireAdmin();
        const columns = Array.from(new Set([...dataset.columns, ...(dataset.details || []), ...(dataset.table === "wallet_balances" ? [] : [dataset.table === "hero_profiles" ? "user_id" : "id"]), ...(dataset.table === "tasks" ? ["version"] : [])])).join(",");
        let query = getSupabase().from(dataset.table).select(columns, { count: "exact" });
        if (queue !== "all") query = (queue === "admin" ? query.eq("status", "draft").eq("approval_status", "pending").or("approval_requested_at.not.is.null,pricing_status.in.(pending,question,offered,rejected,accepted)") : query.eq("status", "draft").in("pricing_status", pricingQueues[queue].states))
          .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`);
        const response = await query.order(dataset.order, { ascending: dataset.table === "categories" || dataset.table === "wallet_balances" }).range(page * pageSize, (page + 1) * pageSize - 1);
        if (response.error) throw new Error(response.error.message);
        if (alive) setResult({ rows: (response.data || []) as unknown as Row[], count: response.count ?? 0 });
      } catch (error) { if (alive) setResult({ rows: [], count: 0, error: message(error) }); }
      finally { if (alive) setLoading(false); }
    })();
    return () => { alive = false; };
  }, [dataset, page, revision, localRevision, queue]);
  async function mutate() {
    if (!selected || !action || saving) return;
    const generation = mutationGeneration.current;
    setSaving(true); setActionError(""); setSuccess("");
    try {
      const identity = await requireAdmin();
      if (identity.id !== admin.id) throw new Error("Session changed. Refresh and try again.");
      if (dataset.table === "service_provider_profiles") {
        if (!identity.roles.some(role => ["super_admin", "operations"].includes(role))) throw new Error("An operations membership is required.");
        const response = await getSupabase().rpc("admin_review_provider", { p_provider_id: selected.id, p_status: action, p_notes: notes.trim() || null });
        if (response.error) throw new Error(response.error.message);
        if (!response.data) throw new Error("No row updated. Access may have changed or this record was modified. Refresh and retry.");
      } else if (dataset.table === "hero_profiles") {
        if (!identity.roles.some(role => ["super_admin", "kyc", "operations"].includes(role))) throw new Error("A KYC or operations membership is required.");
        const response = await getSupabase().rpc("admin_review_hero", { p_hero_id: selected.user_id, p_status: action });
        if (response.error) throw new Error(response.error.message);
        if (!response.data) throw new Error("The database did not confirm the review.");
      } else if (dataset.table === "support_tickets") {
        if (!identity.roles.some(role => ["super_admin", "support", "operations"].includes(role))) throw new Error("A support or operations membership is required.");
        const response = await getSupabase().rpc("admin_set_ticket_status", { p_ticket_id: selected.id, p_status: action });
        if (response.error) throw new Error(response.error.message);
        if (!response.data) throw new Error("The database did not confirm the ticket update.");
      } else {
        const response = await getSupabase().rpc("transition_task_status", { p_task_id: selected.id, p_to: action, p_expected_version: selected.version, p_payload: { admin_note: notes.trim() } });
        if (response.error) throw new Error(response.error.message);
        if (!response.data) throw new Error("The database did not confirm the transition.");
      }
      if (generation === mutationGeneration.current) {
        setSuccess("Database confirmed the update."); setSelected(null); setLocalRevision(value => value + 1);
      }
    } catch (error) { if (generation === mutationGeneration.current) setActionError(message(error)); }
    finally { if (generation === mutationGeneration.current) setSaving(false); }
  }
  const rows = result?.rows.filter(row => dataset.columns.some(key => format(row[key], key).toLowerCase().includes(search.toLowerCase()))) || [];
  const providerAllowed = admin.roles.some(role => ["super_admin", "operations"].includes(role));
  const heroReviewAllowed = admin.roles.some(role => ["super_admin", "kyc", "operations"].includes(role));
  const supportAllowed = admin.roles.some(role => ["super_admin", "support", "operations"].includes(role));
  const actions = selected ? dataset.table === "service_provider_profiles" && providerAllowed ? ["under_review", "approved", "rejected", "suspended"].filter(value => value !== selected.review_status) : dataset.table === "hero_profiles" && heroReviewAllowed ? ["pending", "approved", "rejected"].filter(value => value !== selected.kyc_status) : dataset.table === "support_tickets" && supportAllowed ? ["open", "in_progress", "waiting_user", "resolved", "closed"].filter(value => value !== selected.status) : dataset.table === "tasks" ? taskTransitions[String(selected.status)] || [] : [] : [];
  return <div className="space-y-5">
    <Notice>{dataset.reason}</Notice>
    {success && <Notice>{success}</Notice>}
    {catalogEdit !== undefined && <CategoryEditor initial={catalogEdit} onClose={() => setCatalogEdit(undefined)} onSaved={() => { setCatalogEdit(undefined); setLocalRevision(value => value + 1); setSuccess("Category saved in Supabase."); }} />}
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 p-5"><h2 className="font-semibold">{dataset.label} <span className="ml-2 text-xs font-normal text-slate-400">{loading ? "Loading…" : result?.error ? "Unavailable" : `${result?.count ?? 0} visible records`}</span></h2><div className="records-toolbar flex items-center gap-3">{dataset.table === "tasks" && canReview(admin.roles) && <label className="flex items-center gap-2 text-sm">Task queue<select className="rounded-lg border p-2" value={queue} onChange={e => { setQueue(e.target.value as keyof typeof pricingQueues); setPage(0); setSearch(""); }}>
        {Object.entries(pricingQueues).map(([value, item]) => <option key={value} value={value}>{item.label}</option>)}
      </select></label>}{dataset.table === "categories" && providerAllowed && <button className={button} onClick={() => setCatalogEdit(null)}>New category</button>}<label className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2"><Search size={15} className="text-slate-400"/><input aria-label="Search this page" className="w-48 text-sm outline-none" placeholder="Search this page…" value={search} onChange={event => setSearch(event.target.value)}/></label></div></div>
      {loading ? <div className="p-10 text-center text-sm text-slate-500" role="status">Loading live {dataset.label.toLowerCase()}…</div> : result?.error ? <div className="space-y-4 p-8"><p role="alert" className="text-sm text-red-700">Could not load records: {result.error}</p><button className={button} onClick={() => setLocalRevision(value => value + 1)}>Retry</button></div> : rows.length === 0 ? <div className="p-12 text-center"><h3 className="font-semibold">{search ? "No matches on this page" : "No visible records"}</h3><p className="mt-2 text-sm text-slate-500">{search ? "Clear the search or check another page." : "The database returned no rows for your current access and page."}</p></div> : <div className="overflow-x-auto"><table className="records-table w-full text-left text-sm"><thead className="bg-slate-50 text-xs text-slate-500"><tr>{dataset.columns.map(key => <th className="whitespace-nowrap px-5 py-3 font-medium" key={key}>{key.replaceAll("_", " ")}</th>)}<th className="px-5 py-3">Details</th></tr></thead><tbody>{rows.map((row, index) => <tr key={String(row.id || row.user_id || `${row.wallet_id}-${row.bucket}-${index}`)} className="border-t border-slate-100 hover:bg-slate-50">{dataset.columns.map(key => <td key={key} data-label={key.replaceAll("_", " ")} className="max-w-[260px] truncate whitespace-nowrap px-5 py-4" title={format(row[key], key)}>{key.includes("status") ? <span className="rounded-full bg-lime px-2.5 py-1 text-xs font-medium">{format(row[key], key).replaceAll("_", " ")}</span> : format(row[key], key)}</td>)}<td className="record-actions px-5 py-4"><div className="flex gap-3"><button className="text-sm font-medium text-green-700" onClick={() => { setSelected(row); setAction(""); setNotes(""); setActionError(""); setSuccess(""); }}>Inspect</button>{dataset.table === "categories" && providerAllowed && <button className="text-sm font-medium text-green-700" onClick={() => { setCatalogEdit(row); setSuccess(""); }}>Edit</button>}</div></td></tr>)}</tbody></table></div>}
      <div className="flex items-center justify-between border-t border-slate-100 p-5"><span className="text-xs text-slate-500">Page {page + 1} · {pageSize} records per page · search covers this page</span><div className="flex gap-2"><button aria-label="Previous page" className={button} disabled={page === 0 || loading} onClick={() => setPage(value => value - 1)}><ArrowLeft size={16}/></button><button aria-label="Next page" className={button} disabled={loading || Boolean(result?.error) || (page + 1) * pageSize >= (result?.count || 0)} onClick={() => setPage(value => value + 1)}><ArrowRight size={16}/></button></div></div>
    </section>
    {selected && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 p-5" onClick={closeInspection}><section role="dialog" aria-modal="true" aria-labelledby="record-title" className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-7 shadow-xl" onClick={event => event.stopPropagation()}><div className="mb-5 flex justify-between"><h2 id="record-title" className="text-xl font-semibold">{dataset.table === "tasks" ? format(selected.title) : "Record details"}</h2><button aria-label="Close details" disabled={saving} onClick={closeInspection}><X size={20}/></button></div>{dataset.table === "tasks" && <section className="mb-4 space-y-2">
      <p className="text-sm text-slate-500">{format(selected.task_number)} · {selected.scheduled_for ? new Date(String(selected.scheduled_for)).toLocaleString("en-IN") : "As soon as possible"} · {format(selected.payment_method)}</p>
      <p className="whitespace-pre-wrap">{format(selected.description)}</p>
      {selected.customer_budget_paise != null && <p className="text-sm">{selected.pricing_status === "accepted" ? "Accepted price" : "Customer budget"} · {format(selected.customer_budget_paise, "customer_budget_paise")}</p>}
      {Boolean(selected.instructions) && <InstructionDetails value={selected.instructions}/>}
    </section>}<details open={dataset.table !== "tasks"}><summary className="cursor-pointer font-medium">Record fields</summary><dl className="space-y-3">{Object.entries(selected).map(([key, value]) => <div key={key} className="grid grid-cols-1 sm:grid-cols-[160px_minmax(0,1fr)] gap-4 border-b border-slate-100 pb-3 text-sm"><dt className="text-slate-500">{key.replaceAll("_", " ")}</dt><dd className="whitespace-pre-wrap break-words">{dataset.table === "tasks" && key === "instructions" ? <InstructionDetails value={value}/> : format(value, key)}</dd></div>)}</dl></details>
      {dataset.table === "tasks" && <>{canReview(admin.roles) && (selected.approval_status === "pending" || !["legacy", "collecting"].includes(String(selected.pricing_status))) && <TaskPricing canApprove={admin.roles.some(role => ["operations", "super_admin"].includes(role))} key={`pricing-${selected.id}`} adminId={admin.id} task={selected} onBusyChange={setSaving} onReviewed={updateReviewedTask} onSaved={notice => { setSuccess(notice); setSelected(null); setLocalRevision(value => value + 1); }}/>}<TaskBriefMedia key={String(selected.id)} taskId={String(selected.id)}/><AdminHeroWorkNotes key={`work-notes-${selected.id}`} taskId={String(selected.id)}/><TaskLocations key={String(selected.id)} taskId={String(selected.id)} /></>}
      {dataset.table === "hero_profiles" && <KycEvidence key={String(selected.user_id)} heroId={String(selected.user_id)} />}
      {actions.length ? <form className="mt-6 space-y-4" onSubmit={event => { event.preventDefault(); void mutate(); }}><label className="block text-sm font-medium">New status<select required disabled={saving} className="mt-2 w-full rounded-xl border p-3" value={action} onChange={event => setAction(event.target.value)}><option value="">Choose an authorized action</option>{actions.map(value => <option key={value} value={value}>{value.replaceAll("_", " ")}</option>)}</select></label><label className="block text-sm font-medium">Review / audit note<textarea disabled={saving} className="mt-2 w-full rounded-xl border p-3" value={notes} onChange={event => setNotes(event.target.value)} maxLength={2000}/></label><Notice>This changes a live record. The database validates permissions and the current state before confirming the update.</Notice>{actionError && <p role="alert" className="text-sm text-red-700">{actionError}</p>}<button disabled={!action || saving} className={button}>{saving ? "Submitting…" : "Confirm status update"}</button></form> : dataset.table === "tasks" ? null : <div className="mt-6"><Notice>{dataset.reason}</Notice><button disabled className={`mt-4 ${button}`}>Editing unavailable</button></div>}
    </section></div>}
  </div>;
}

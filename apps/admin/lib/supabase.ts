import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | undefined;
export function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("Supabase configuration is missing. Set the public URL and publishable key in apps/admin/.env.local.");
  client ??= createClient(url, key);
  return client;
}

export function normalizeEmail(value: string) {
  const email = value.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Enter a valid email address.");
  return email;
}

// These checks control presentation. Supabase grants, RLS and RPCs authorize every request.
export async function requireAdmin() {
  const db = getSupabase();
  const { data: { user }, error } = await db.auth.getUser();
  if (error) throw new Error(error.message);
  if (!user) throw new Error("Sign in to continue.");
  const [membership, profile] = await Promise.all([
    db.from("admin_memberships").select("role").eq("user_id", user.id),
    db.from("profiles").select("full_name,status").eq("id", user.id).single(),
  ]);
  if (membership.error) throw new Error(`Admin membership verification failed: ${membership.error.message}`);
  if (profile.error) throw new Error(`Account verification failed: ${profile.error.message}`);
  if (!membership.data?.length || profile.data.status !== "active") throw new Error("Access denied. An active account with a database admin membership is required.");
  return { id: user.id, name: profile.data.full_name as string, roles: membership.data.map(row => String(row.role)) };
}

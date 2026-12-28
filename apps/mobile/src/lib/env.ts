const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim();
const supabasePublishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim()
  || process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim();

export const env = {
  supabaseUrl,
  supabasePublishableKey,
} as const;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabasePublishableKey);

import { createClient } from "@supabase/supabase-js";
import { reportClientError } from "./diagnostics";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const publishableKey = (
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ??
  import.meta.env.VITE_SUPABASE_ANON_KEY
) as string | undefined;

const monitoredFetch: typeof fetch = async (input, init) => {
  try {
    const response = await fetch(input, init);
    if (response.status >= 500) {
      reportClientError("supabase.backend", `Supabase API returned HTTP ${response.status}`);
    }
    return response;
  } catch (error) {
    reportClientError("supabase.network", error);
    throw error;
  }
};

export const isSupabaseConfigured = Boolean(url && publishableKey);

export const supabase = isSupabaseConfigured
  ? createClient(url!, publishableKey!, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
      global: { fetch: monitoredFetch },
    })
  : null;

/**
 * Supabase client for TranspoGuide (Phase 8.1).
 *
 * Configuration comes only from environment variables:
 *   - VITE_SUPABASE_URL
 *   - VITE_SUPABASE_PUBLISHABLE_KEY
 *
 * The publishable (anon) key is safe to ship to the browser. The service-role
 * key must never be placed in frontend code or VITE_* variables. It belongs
 * only in server-side Netlify Function environment variables.
 *
 * When the variables are missing the client is `null` and the app keeps using
 * its bundled, read-only dataset. No Supabase request is made.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const env = (import.meta.env ?? {}) as Record<string, string | undefined>;

export const SUPABASE_URL: string | undefined = env.VITE_SUPABASE_URL;
export const SUPABASE_PUBLISHABLE_KEY: string | undefined =
  env.VITE_SUPABASE_PUBLISHABLE_KEY;

export function isSupabaseConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY);
}

let cachedClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!cachedClient) {
    cachedClient = createClient(SUPABASE_URL as string, SUPABASE_PUBLISHABLE_KEY as string, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }
  return cachedClient;
}

/** Convenience export. `null` when Supabase is not configured. */
export const supabase: SupabaseClient | null = getSupabaseClient();

export type { SupabaseClient };

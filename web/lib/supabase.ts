import { createClient, SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://kbtrfoztvcaaaknpniyt.supabase.co";
export const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
export const functionsUrl = `${url}/functions/v1`;

let client: SupabaseClient | null = null;
/** Created in the browser only (static export prerenders without keys). */
export function sb(): SupabaseClient {
  if (!client) client = createClient(url, anonKey, { auth: { persistSession: true } });
  return client;
}

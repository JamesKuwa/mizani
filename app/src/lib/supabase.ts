import 'react-native-url-polyfill/auto';
import { createClient, type SupportedStorage } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { SUPABASE_ANON_KEY, SUPABASE_URL } from '../config';

export { SUPABASE_ANON_KEY, SUPABASE_URL };
/** False only in a build made without the anon key (CI always passes it). */
export const hasSupabase = !!SUPABASE_URL && !!SUPABASE_ANON_KEY;

/**
 * SecureStore caps values at ~2 KB, and a Supabase session is larger,
 * so the session is split across numbered chunks.
 */
const CHUNK = 1800;
const safeKey = (k: string) => k.replace(/[^A-Za-z0-9._-]/g, '_');

const chunkedSecureStore: SupportedStorage = {
  async getItem(key) {
    const k = safeKey(key);
    const count = await SecureStore.getItemAsync(`${k}.n`);
    if (!count) return SecureStore.getItemAsync(k);
    let out = '';
    for (let i = 0; i < Number(count); i++) {
      const part = await SecureStore.getItemAsync(`${k}.${i}`);
      if (part == null) return null;
      out += part;
    }
    return out;
  },
  async setItem(key, value) {
    const k = safeKey(key);
    await chunkedSecureStore.removeItem(key);
    const n = Math.ceil(value.length / CHUNK);
    for (let i = 0; i < n; i++) await SecureStore.setItemAsync(`${k}.${i}`, value.slice(i * CHUNK, (i + 1) * CHUNK));
    await SecureStore.setItemAsync(`${k}.n`, String(n));
  },
  async removeItem(key) {
    const k = safeKey(key);
    const count = await SecureStore.getItemAsync(`${k}.n`);
    if (count) for (let i = 0; i < Number(count); i++) await SecureStore.deleteItemAsync(`${k}.${i}`);
    await SecureStore.deleteItemAsync(`${k}.n`);
    await SecureStore.deleteItemAsync(k);
  },
};

const webStorage: SupportedStorage = {
  getItem: async (k) => (typeof localStorage === 'undefined' ? null : localStorage.getItem(k)),
  setItem: async (k, v) => {
    if (typeof localStorage !== 'undefined') localStorage.setItem(k, v);
  },
  removeItem: async (k) => {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(k);
  },
};

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY || 'missing-anon-key', {
  auth: {
    storage: Platform.OS === 'web' ? webStorage : chunkedSecureStore,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
    flowType: 'pkce',
  },
});

/** Turn Supabase / Postgres / Edge Function errors into sentences people can act on. */
export function friendlyError(e: unknown): string {
  const err = e as { message?: string; code?: string; context?: unknown } | null;
  const msg = err?.message ?? String(e);
  const map: [RegExp, string][] = [
    [/sold_out/, 'Sold out for that date. Pick another day.'],
    [/no_inventory_for_date/, 'This pass isn’t open for booking on that date.'],
    [/date_in_past/, 'That date has passed. Pick another day.'],
    [/bad_guest_count/, 'Check the number of guests for this pass.'],
    [/not_group_eligible/, 'This pass can’t be split.'],
    [/pass_not_found/, 'This pass isn’t on sale right now.'],
    [/drop_not_live|drop_item_not_found/, 'This drop deal has ended.'],
    [/resident_rejected/, 'Resident pricing isn’t available on this account. Choose non-resident.'],
    [/shares_must_equal_total/, 'The shares don’t add up to the total.'],
    [/invalid_phone/, 'Enter a Safaricom number like 0712 345 678.'],
    [/hold_expired/, 'Your 10-minute hold ran out. Start again to hold a new spot.'],
    [/not_payable/, 'This booking can’t be paid any more. Start a new one.'],
    [/stk_failed/, 'M-Pesa didn’t accept the request. Check the number and try again.'],
    [/sign_in_required|not_authenticated|JWT/i, 'Sign in first (Me tab).'],
    [/active_bookings/, 'You have an upcoming booking. You can delete your account after your trip.'],
    [/Token has expired or is invalid/i, 'That link has expired. Request a new one.'],
    [/rate limit|too many/i, 'Too many emails sent for now. Wait a few minutes and try again.'],
    [/Network request failed|Failed to fetch|FunctionsFetchError/i, 'No connection. Check your internet and try again.'],
  ];
  for (const [re, text] of map) if (re.test(msg)) return text;
  return msg || 'Something went wrong. Please try again.';
}

/** Edge Functions return {error: "..."} with a non-2xx status; read the body so we can show it. */
export async function functionError(e: unknown): Promise<string> {
  const ctx = (e as { context?: { json?: () => Promise<unknown> } })?.context;
  if (ctx && typeof ctx.json === 'function') {
    try {
      const j = (await ctx.json()) as { error?: string; detail?: string };
      if (j?.error) return friendlyError({ message: j.error });
    } catch {
      /* fall through */
    }
  }
  return friendlyError(e);
}

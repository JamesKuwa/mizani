import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { addDaysStr, nairobiToday } from './format';
import { functionError, supabase } from './supabase';
import type { Booking, DropItem, FeedVenue, InventoryDay, Pass, PaymentStatus, Tier, Venue, Voucher } from './types';

/**
 * Data layer over the Mizani backend (docs/SPEC.md, supabase/migrations).
 * Mirrors the Flutter app's services/api.dart: network first, last good copy from
 * AsyncStorage when offline, so Discover, venues and bookings still open with no signal.
 */

const CACHE = 'mizani.cache.v1:';

async function netFirst<T>(key: string, load: () => Promise<T>): Promise<T> {
  try {
    const v = await load();
    AsyncStorage.setItem(CACHE + key, JSON.stringify(v)).catch(() => {});
    return v;
  } catch (e) {
    const raw = await AsyncStorage.getItem(CACHE + key).catch(() => null);
    if (raw) return JSON.parse(raw) as T;
    throw e;
  }
}

export type FeedFilter = {
  origin: 'nairobi' | 'mombasa';
  region?: string | null;
  vibe?: string | null;
  budget?: string | null;
};

/** Live venues only (the view filters status = 'live'), nearest first from the chosen origin. */
export async function feed(f: FeedFilter): Promise<FeedVenue[]> {
  const key = `feed:${f.origin}:${f.region ?? ''}:${f.vibe ?? ''}:${f.budget ?? ''}`;
  return netFirst(key, async () => {
    let q = supabase.from('feed_venues').select('*').eq('origin_slug', f.origin);
    if (f.region) q = q.eq('region_slug', f.region);
    if (f.budget) q = q.eq('budget', f.budget);
    if (f.vibe) q = q.contains('vibes', [f.vibe]);
    const { data, error } = await q.order('drive_minutes');
    if (error) throw error;
    return (data ?? []) as FeedVenue[];
  });
}

export async function venue(id: string): Promise<Venue> {
  return netFirst(`venue:${id}`, async () => {
    const { data, error } = await supabase.from('venues').select('*, passes(*)').eq('id', id).single();
    if (error) throw error;
    const v = data as Venue;
    v.passes = (v.passes ?? []).filter((p: Pass) => p.active).sort((a, b) => a.price_resident_kes - b.price_resident_kes);
    return v;
  });
}

/** Coordinates and drive times come from the feed_venues view (PostGIS geo → lat/lng). */
export async function venuePoint(id: string): Promise<{ lat: number; lng: number; drives: { origin: string; minutes: number }[] } | null> {
  return netFirst(`venuept:${id}`, async () => {
    const { data, error } = await supabase.from('feed_venues').select('lat,lng,origin_slug,drive_minutes').eq('id', id);
    if (error) throw error;
    const rows = (data ?? []) as { lat: number | null; lng: number | null; origin_slug: string; drive_minutes: number }[];
    const first = rows.find((r) => r.lat != null && r.lng != null);
    if (!first) return null;
    return { lat: first.lat!, lng: first.lng!, drives: rows.map((r) => ({ origin: r.origin_slug, minutes: r.drive_minutes })) };
  });
}

/** Latest 1 USD = x KES rate. */
export async function usdKes(): Promise<number | null> {
  return netFirst('fx', async () => {
    const { data, error } = await supabase.from('fx_rates').select('usd_kes').order('day', { ascending: false }).limit(1).maybeSingle();
    if (error) throw error;
    return data ? Number((data as { usd_kes: number }).usd_kes) : null;
  });
}

/** Dates in the next ~4 months with seats left for a pass. */
export async function availability(passId: string): Promise<InventoryDay[]> {
  const from = nairobiToday();
  const to = addDaysStr(from, 120);
  const { data, error } = await supabase
    .from('pass_inventory')
    .select('visit_date,capacity,held,sold')
    .eq('pass_id', passId)
    .gte('visit_date', from)
    .lte('visit_date', to)
    .order('visit_date');
  if (error) throw error;
  return ((data ?? []) as InventoryDay[]).filter((d) => d.capacity - d.held - d.sold > 0);
}

export async function createBooking(a: {
  passId: string;
  visitDate: string;
  guests: number;
  tier: Tier;
  mode: 'solo' | 'split';
  dropId?: string | null;
  holderName?: string | null;
}): Promise<Booking> {
  const { data, error } = await supabase.rpc('create_booking', {
    p_pass: a.passId,
    p_visit_date: a.visitDate,
    p_guests: a.guests,
    p_quantity: 1,
    p_tier: a.tier,
    p_mode: a.mode,
    p_drop: a.dropId ?? null,
    p_holder_name: a.holderName || null,
  });
  if (error) throw error;
  return data as Booking;
}

/** shares: [{phone, name, share_kes (cents)}], must sum to the booking total. Returns the share code. */
export async function openSplit(bookingId: string, shares: { phone: string; name: string; share_kes: number }[], hours = 6): Promise<string> {
  const { data, error } = await supabase.rpc('open_split', { p_booking: bookingId, p_shares: shares, p_hours: hours });
  if (error) throw error;
  return (data as { share_code: string }).share_code;
}

/** Public split status (same RPC the web /split page reads). */
export async function splitPublic(code: string) {
  const { data, error } = await supabase.rpc('get_split_public', { p_code: code });
  if (error) throw error;
  return data as { target_kes: number; paid_kes: number; status: string; deadline: string; contributors: { id: string; name: string; owe_kes: number; paid_kes: number }[] } | null;
}

/** Sends the M-Pesa STK prompt for the booking's balance. One Idempotency-Key per tap of Pay. */
export async function stkPush(bookingId: string, phone: string): Promise<{ payment_id: string; amount_kes?: number; message?: string }> {
  const { data, error } = await supabase.functions.invoke('mpesa-stk', {
    body: { booking_id: bookingId, phone },
    headers: { 'Idempotency-Key': Crypto.randomUUID() },
  });
  if (error) throw new Error(await functionError(error));
  if (!data?.payment_id) throw new Error('M-Pesa didn’t accept the request. Try again.');
  return data;
}

export async function paymentStatus(paymentId: string): Promise<PaymentStatus> {
  const { data, error } = await supabase.from('payments').select('status').eq('id', paymentId).single();
  if (error) throw error;
  return (data as { status: PaymentStatus }).status;
}

const BOOKING_SELECT = '*, passes(title), venues(name, gate_phone, emergency_phone, road_notes)';

export async function myBookings(): Promise<Booking[]> {
  const { data: u } = await supabase.auth.getSession();
  const uid = u.session?.user.id;
  if (!uid) return [];
  return netFirst(`bookings:${uid}`, async () => {
    const { data, error } = await supabase.from('bookings').select(BOOKING_SELECT).eq('user_id', uid).order('visit_date');
    if (error) throw error;
    return (data ?? []) as Booking[];
  });
}

export async function voucher(bookingId: string): Promise<Voucher> {
  const { data, error } = await supabase.functions.invoke('voucher', { body: { booking_id: bookingId } });
  if (error) throw new Error(await functionError(error));
  return data as Voucher;
}

export async function voucherPublicKey(): Promise<string> {
  const { data, error } = await supabase.functions.invoke('voucher', { method: 'GET' });
  if (error) throw new Error(await functionError(error));
  return (data as { public_key: string }).public_key;
}

/** Weekend Drop deals that are live right now. */
export async function liveDrops(): Promise<DropItem[]> {
  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from('flash_drop_items')
    .select('*, flash_drops!inner(id,title,release_at,ends_at), passes(title, price_resident_kes, venue_id, venues(name, region_slug))')
    .lte('flash_drops.release_at', now)
    .gte('flash_drops.ends_at', now);
  if (error) throw error;
  return (data ?? []) as DropItem[];
}

export async function deleteAccount(): Promise<void> {
  const { error } = await supabase.functions.invoke('delete-account', { body: { confirm: 'DELETE' } });
  if (error) throw new Error(await functionError(error));
}

/** Driving route from an origin city to the venue (public OSRM demo server, car profile). */
export async function drivingRoute(from: { lat: number; lng: number }, to: { lat: number; lng: number }) {
  const url = `https://router.project-osrm.org/route/v1/driving/${from.lng.toFixed(6)},${from.lat.toFixed(6)};${to.lng.toFixed(6)},${to.lat.toFixed(6)}?overview=simplified&geometries=geojson`;
  return netFirst(`route:${url}`, async () => {
    const r = await fetch(url);
    const d = (await r.json()) as { code: string; routes?: { distance: number; duration: number; geometry: { coordinates: [number, number][] } }[] };
    if (d.code !== 'Ok' || !d.routes?.length) throw new Error('No route');
    const best = d.routes[0]!;
    return { km: best.distance / 1000, minutes: Math.round(best.duration / 60), line: best.geometry.coordinates };
  });
}

/** Origin cities (supabase/seed.sql origin_cities). */
export const ORIGIN_POINTS: Record<string, { lat: number; lng: number; name: string }> = {
  nairobi: { lat: -1.2921, lng: 36.8219, name: 'Nairobi' },
  mombasa: { lat: -4.0435, lng: 39.6682, name: 'Mombasa' },
};

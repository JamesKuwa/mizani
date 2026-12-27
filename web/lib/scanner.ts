// Offline gate scanner state. Everything lives on the device so the gate keeps working
// with no signal: the voucher PUBLIC key (never the private key), the next 3 days of
// bookings for manual short-code entry, and a queue of redemptions to sync.
import * as ed from "@noble/ed25519";
import { anonKey, functionsUrl } from "./supabase";

export type CachedBooking = { id: string; short_code: string; holder_name: string | null; guests: number; visit_date: string; status: string };
export type Device = { device_id: string; pin: string; venue: { id: string; name: string }; public_key: string; bookings: CachedBooking[]; synced_at: string };
export type Queued = { booking_id: string; scanned_at: string; short_code: string; holder: string };
export type Verdict =
  | { ok: true; booking_id: string; holder: string; guests: number; code: string }
  | { ok: false; reason: string };

const K_DEVICE = "mz_scanner_device_v1";
const K_QUEUE = "mz_scanner_queue_v1";
const K_DONE = "mz_scanner_redeemed_v1"; // booking ids redeemed on this device

const read = <T,>(k: string, d: T): T => {
  try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : d; } catch { return d; }
};
const write = (k: string, v: unknown) => localStorage.setItem(k, JSON.stringify(v));

export const device = () => read<Device | null>(K_DEVICE, null);
export const queue = () => read<Queued[]>(K_QUEUE, []);
const done = () => new Set(read<string[]>(K_DONE, []));

export function forget() {
  [K_DEVICE, K_QUEUE, K_DONE].forEach((k) => localStorage.removeItem(k));
}

async function call(body: unknown) {
  const r = await fetch(`${functionsUrl}/scanner-sync`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: anonKey, Authorization: `Bearer ${anonKey}` },
    body: JSON.stringify(body),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error ?? `http_${r.status}`);
  return j;
}

/** Sign the device in (needs signal once) and cache key + bookings. */
export async function bootstrap(device_id: string, pin: string): Promise<Device> {
  const j = await call({ action: "bootstrap", device_id, pin });
  const d: Device = { device_id, pin, venue: j.venue, public_key: j.public_key, bookings: j.bookings, synced_at: new Date().toISOString() };
  write(K_DEVICE, d);
  return d;
}

/** Push queued redemptions, then refresh the booking cache. Safe to call any time. */
export async function sync(): Promise<{ sent: number; conflicts: string[] }> {
  const d = device();
  if (!d) return { sent: 0, conflicts: [] };
  const q = queue();
  const conflicts: string[] = [];
  if (q.length) {
    const j = await call({ action: "sync", device_id: d.device_id, pin: d.pin, redemptions: q.map(({ booking_id, scanned_at }) => ({ booking_id, scanned_at })) });
    const results: { booking_id: string; result: string }[] = j.results ?? [];
    const settled = new Set<string>();
    for (const r of results) {
      if (r.result === "error") continue; // retry next time
      settled.add(r.booking_id);
      if (r.result !== "ok") conflicts.push(`${q.find((x) => x.booking_id === r.booking_id)?.short_code ?? r.booking_id}: ${r.result}`);
    }
    write(K_QUEUE, queue().filter((x) => !settled.has(x.booking_id)));
  }
  await bootstrap(d.device_id, d.pin).catch(() => undefined);
  return { sent: q.length, conflicts };
}

function fromB64url(s: string): Uint8Array {
  const norm = s.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(norm + "===".slice((norm.length + 3) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

/** Today's date in Africa/Nairobi, YYYY-MM-DD. */
export function todayEat(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Nairobi" }).format(new Date());
}

function admit(d: Device, booking_id: string, code: string, holder: string, guests: number): Verdict {
  const redeemed = done();
  const cached = d.bookings.find((b) => b.id === booking_id);
  if (redeemed.has(booking_id) || cached?.status === "redeemed") return { ok: false, reason: "Already used" };
  redeemed.add(booking_id);
  write(K_DONE, [...redeemed]);
  write(K_QUEUE, [...queue(), { booking_id, scanned_at: new Date().toISOString(), short_code: code, holder }]);
  return { ok: true, booking_id, holder, guests, code };
}

/** Verify a scanned QR token offline with the cached Ed25519 public key. */
export async function checkToken(token: string): Promise<Verdict> {
  const d = device();
  if (!d) return { ok: false, reason: "Device not set up" };
  const [body, sig] = token.trim().split(".");
  if (!body || !sig) return { ok: false, reason: "Not a Mizani pass" };
  let valid = false;
  try {
    valid = await ed.verifyAsync(fromB64url(sig), fromB64url(body), fromB64url(d.public_key));
  } catch { valid = false; }
  if (!valid) return { ok: false, reason: "Fake or altered pass" };
  const p = JSON.parse(new TextDecoder().decode(fromB64url(body))) as { b: string; c: string; ve: string; d: string; g: number; n: string; x: number };
  if (p.ve !== d.venue.id) return { ok: false, reason: "Pass is for another venue" };
  if (p.d !== todayEat()) return { ok: false, reason: `Pass is for ${p.d}` };
  if (p.x * 1000 < Date.now()) return { ok: false, reason: "Pass expired" };
  return admit(d, p.b, p.c, p.n, p.g);
}

/** Manual backup code, checked against the cached bookings. */
export function checkCode(code: string): Verdict {
  const d = device();
  if (!d) return { ok: false, reason: "Device not set up" };
  const b = d.bookings.find((x) => x.short_code.toUpperCase() === code.trim().toUpperCase());
  if (!b) return { ok: false, reason: "Code not found (sync when you have signal)" };
  if (b.visit_date !== todayEat()) return { ok: false, reason: `Booking is for ${b.visit_date}` };
  return admit(d, b.id, b.short_code, b.holder_name ?? "Guest", b.guests);
}

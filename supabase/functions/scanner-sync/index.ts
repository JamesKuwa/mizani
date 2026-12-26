// Gate scanner (PWA) endpoint. Auth = device id + venue-issued PIN.
// POST { action: "bootstrap", device_id, pin }
//   → { venue, public_key, bookings: [{id, short_code, holder_name, guests, visit_date, status}] }
//     (today + next 2 days, so manual short-code entry works offline)
// POST { action: "sync", device_id, pin, redemptions: [{ booking_id, scanned_at }] }
//   → { results: [{ booking_id, result }] }  result: ok | already_redeemed | wrong_venue | not_confirmed | ...
import { admin, cors, env, json } from "../_shared/util.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const body = await req.json().catch(() => ({}));
  const { action, device_id, pin } = body;
  if (!device_id || !pin) return json({ error: "bad_request" }, 400);

  const db = admin();
  const { data: venueId, error } = await db.rpc("verify_scanner", { p_device: device_id, p_pin: String(pin) });
  if (error || !venueId) return json({ error: "invalid_device_or_pin" }, 401);

  if (action === "bootstrap") {
    const today = new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10); // EAT date
    const until = new Date(Date.now() + 3 * 3600_000 + 2 * 86400_000).toISOString().slice(0, 10);
    const [{ data: venue }, { data: bookings }] = await Promise.all([
      db.from("venues").select("id,name").eq("id", venueId).single(),
      db.from("bookings").select("id,short_code,holder_name,guests,visit_date,status")
        .eq("venue_id", venueId).in("status", ["confirmed", "redeemed"])
        .gte("visit_date", today).lte("visit_date", until),
    ]);
    return json({ venue, public_key: env("VOUCHER_ED25519_PUBLIC_KEY"), bookings: bookings ?? [] });
  }

  if (action === "sync") {
    const list: { booking_id: string; scanned_at: string }[] = (body.redemptions ?? []).slice(0, 500);
    const results = [];
    for (const r of list) {
      const { data, error: e } = await db.rpc("redeem_booking", {
        p_booking: r.booking_id,
        p_device: device_id,
        p_scanned_at: r.scanned_at,
      });
      results.push({ booking_id: r.booking_id, result: e ? "error" : data });
    }
    return json({ results });
  }

  return json({ error: "unknown_action" }, 400);
});

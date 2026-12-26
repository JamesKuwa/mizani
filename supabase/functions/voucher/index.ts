// GET  /functions/v1/voucher            → { public_key }  (scanners & app cache this)
// POST /functions/v1/voucher {booking_id} → { token, short_code, payload }  (owner or group member, confirmed bookings)
import { admin, cors, env, json, userIdFrom } from "../_shared/util.ts";
import { signVoucher, voucherExpiry } from "../_shared/voucher.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });

  if (req.method === "GET") {
    return json({ alg: "Ed25519", public_key: env("VOUCHER_ED25519_PUBLIC_KEY") });
  }
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const uid = await userIdFrom(req);
  if (!uid) return json({ error: "sign_in_required" }, 401);

  const { booking_id } = await req.json().catch(() => ({}));
  if (!booking_id) return json({ error: "bad_request" }, 400);

  const db = admin();
  const { data: b } = await db.from("bookings")
    .select("id,short_code,user_id,group_id,pass_id,venue_id,visit_date,guests,holder_name,status")
    .eq("id", booking_id).maybeSingle();
  if (!b) return json({ error: "booking_not_found" }, 404);

  let allowed = b.user_id === uid;
  if (!allowed && b.group_id) {
    const { data: m } = await db.from("group_members").select("user_id")
      .eq("group_id", b.group_id).eq("user_id", uid).maybeSingle();
    allowed = !!m;
  }
  if (!allowed) return json({ error: "booking_not_found" }, 404);
  if (b.status !== "confirmed") return json({ error: "not_confirmed", status: b.status }, 409);

  let name = b.holder_name;
  if (!name) {
    const { data: p } = await db.from("profiles").select("full_name").eq("id", b.user_id).maybeSingle();
    name = p?.full_name ?? "Guest";
  }

  const payload = {
    v: 1 as const,
    b: b.id,
    c: b.short_code,
    p: b.pass_id,
    ve: b.venue_id,
    d: b.visit_date,
    g: b.guests,
    n: name,
    x: voucherExpiry(b.visit_date),
  };
  return json({ token: await signVoucher(payload), short_code: b.short_code, payload });
});

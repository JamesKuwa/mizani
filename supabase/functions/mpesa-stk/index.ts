// POST /functions/v1/mpesa-stk
// Body (owner paying own booking, signed in):   { booking_id, phone }
// Body (friend paying a split share, no login):  { share_code, contributor_id, phone }
// Header: Idempotency-Key (recommended; one per tap of "Pay")
import { admin, cors, json, normalizeKePhone, userIdFrom } from "../_shared/util.ts";
import { stkPush } from "../_shared/daraja.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  try {
    const body = await req.json();
    const phone = normalizeKePhone(String(body.phone ?? ""));
    if (!phone) return json({ error: "invalid_phone" }, 400);

    const db = admin();
    const idem = req.headers.get("Idempotency-Key") ?? crypto.randomUUID();

    // replayed tap → return the existing payment
    const { data: existing } = await db.from("payments")
      .select("id,status,checkout_request_id").eq("idempotency_key", idem).maybeSingle();
    if (existing) return json({ payment_id: existing.id, status: existing.status, replay: true });

    let bookingId: string;
    let contributorId: string | null = null;
    let amountCents: number;
    let ref: string;

    if (body.share_code && body.contributor_id) {
      // ── split / chama contribution ──
      const { data: split } = await db.from("split_groups")
        .select("id,booking_id,deadline,members_only, bookings(status,short_code,group_id)")
        .eq("share_code", body.share_code).maybeSingle();
      if (!split) return json({ error: "split_not_found" }, 404);
      // deno-lint-ignore no-explicit-any
      const b: any = split.bookings;
      if (b.status !== "collecting") return json({ error: "split_closed", status: b.status }, 409);
      if (new Date(split.deadline) < new Date()) return json({ error: "split_expired" }, 409);

      if (split.members_only) {
        const uid = await userIdFrom(req);
        if (!uid) return json({ error: "sign_in_required" }, 401);
        const { data: m } = await db.from("group_members").select("user_id")
          .eq("group_id", b.group_id).eq("user_id", uid).maybeSingle();
        if (!m) return json({ error: "not_group_member" }, 403);
      }

      const { data: c } = await db.from("split_contributors")
        .select("id,share_kes,fee_kes,paid_kes").eq("id", body.contributor_id).eq("split_id", split.id).maybeSingle();
      if (!c) return json({ error: "contributor_not_found" }, 404);
      amountCents = Number(c.share_kes) + Number(c.fee_kes) - Number(c.paid_kes);
      if (amountCents <= 0) return json({ error: "already_paid" }, 409);
      bookingId = split.booking_id;
      contributorId = c.id;
      ref = b.short_code;
    } else if (body.booking_id) {
      // ── owner pays full balance ──
      const uid = await userIdFrom(req);
      if (!uid) return json({ error: "sign_in_required" }, 401);
      const { data: b } = await db.from("bookings")
        .select("id,user_id,status,total_kes,fees_kes,paid_kes,short_code,hold_expires_at,mode")
        .eq("id", body.booking_id).maybeSingle();
      if (!b || b.user_id !== uid) return json({ error: "booking_not_found" }, 404);
      if (b.status !== "held") return json({ error: "not_payable", status: b.status }, 409);
      if (b.hold_expires_at && new Date(b.hold_expires_at) < new Date()) return json({ error: "hold_expired" }, 409);
      amountCents = Number(b.total_kes) + Number(b.fees_kes) - Number(b.paid_kes);
      bookingId = b.id;
      ref = b.short_code;
    } else {
      return json({ error: "bad_request" }, 400);
    }

    const amountKes = Math.ceil(amountCents / 100);

    const { data: pay, error: insErr } = await db.from("payments").insert({
      booking_id: bookingId,
      contributor_id: contributorId,
      phone: "+" + phone,
      amount_kes: amountKes * 100,
      idempotency_key: idem,
      status: "initiated",
    }).select("id").single();
    if (insErr) throw insErr;

    const r = await stkPush({ phone, amountKes, accountRef: `MZ${ref}`, description: "Mizani pass" });

    if (r.ResponseCode === "0" && r.CheckoutRequestID) {
      await db.from("payments").update({
        status: "pending",
        merchant_request_id: r.MerchantRequestID,
        checkout_request_id: r.CheckoutRequestID,
        updated_at: new Date().toISOString(),
      }).eq("id", pay.id);
      return json({ payment_id: pay.id, status: "pending", message: r.CustomerMessage, amount_kes: amountKes });
    }

    await db.from("payments").update({
      status: "failed",
      result_desc: r.errorMessage ?? r.ResponseDescription ?? "stk_failed",
      updated_at: new Date().toISOString(),
    }).eq("id", pay.id);
    return json({ error: "stk_failed", detail: r.errorMessage ?? r.ResponseDescription }, 502);
  } catch (e) {
    console.error(e);
    return json({ error: "server_error" }, 500);
  }
});

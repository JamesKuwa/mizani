// POST /functions/v1/delete-account  (user JWT)  body: { confirm: "DELETE" }
// Deletes a traveller's account (Google Play + Kenya Data Protection Act right to erasure).
// Refuses while the user has an upcoming or in-progress booking, so nobody loses a paid pass.
// Personal data is erased: profile name/phone/token, holder names, memberships, staff links,
// resident ID images. Booking and M-Pesa payment records are kept (amounts, receipts, payer
// phone) because tax and payment law require them; they are no longer linked to a named person.
// The auth user is soft-deleted (email and identities removed) so those records stay consistent.
import { admin, cors, json, userIdFrom } from "../_shared/util.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const uid = await userIdFrom(req);
  if (!uid) return json({ error: "sign_in_required" }, 401);
  const body = await req.json().catch(() => ({}));
  if (body.confirm !== "DELETE") return json({ error: "confirm_required" }, 400);

  const db = admin();
  try {
    const today = new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10); // Nairobi date
    const { data: active } = await db.from("bookings").select("id")
      .eq("user_id", uid).in("status", ["held", "collecting", "confirmed"]).gte("visit_date", today).limit(1);
    if (active && active.length) return json({ error: "active_bookings" }, 409);

    // resident ID images (private bucket)
    const { data: docs } = await db.from("resident_verifications").select("storage_path").eq("user_id", uid);
    const paths = (docs ?? []).map((d) => d.storage_path).filter((p): p is string => !!p);
    if (paths.length) await db.storage.from("resident-docs").remove(paths);
    await db.from("resident_verifications").delete().eq("user_id", uid);

    await db.from("group_members").delete().eq("user_id", uid);
    await db.from("venue_staff").delete().eq("user_id", uid);
    await db.from("bookings").update({ holder_name: null }).eq("user_id", uid);
    await db.from("split_contributors").update({ name: null }).eq("user_id", uid);
    await db.from("profiles").update({ full_name: null, phone: null, fcm_token: null, home_city: null }).eq("id", uid);

    const { error } = await db.auth.admin.deleteUser(uid, true); // soft delete
    if (error) throw error;
    return json({ deleted: true });
  } catch (e) {
    console.error(e);
    return json({ error: "server_error" }, 500);
  }
});

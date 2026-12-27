// POST /functions/v1/audio-pack {addon_id, booking_id}
//   → { url, expires_in, title, r2_key }  a short-lived signed R2 GET URL for the pack zip.
// Entitlement is checked with my_audio_packs() running AS the caller (auth.uid()), so the
// same rule the app lists from is the rule that guards the file. No in-app purchase here:
// packs are bought at web checkout (booking_addons) or bundled free with the venue.
import { createClient } from "jsr:@supabase/supabase-js@2";
import { AwsClient } from "npm:aws4fetch@1.0.20";
import { cors, env, json } from "../_shared/util.ts";

const EXPIRES = 900; // 15 minutes, enough to download a pack on a slow line

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const auth = req.headers.get("Authorization");
  if (!auth?.startsWith("Bearer ")) return json({ error: "sign_in_required" }, 401);
  const { addon_id, booking_id } = await req.json().catch(() => ({}));
  if (!addon_id || !booking_id) return json({ error: "bad_request" }, 400);

  const asUser = createClient(env("SUPABASE_URL"), env("SUPABASE_ANON_KEY"), {
    global: { headers: { Authorization: auth } },
    auth: { persistSession: false },
  });
  const { data, error } = await asUser.rpc("my_audio_packs");
  if (error) return json({ error: "sign_in_required" }, 401);
  const pack = (data as { addon_id: string; booking_id: string; title: string; r2_key: string }[])
    .find((p) => p.addon_id === addon_id && p.booking_id === booking_id);
  if (!pack) return json({ error: "not_entitled" }, 404);

  const account = Deno.env.get("R2_ACCOUNT_ID");
  const keyId = Deno.env.get("R2_ACCESS_KEY_ID");
  const secret = Deno.env.get("R2_SECRET_ACCESS_KEY");
  const bucket = Deno.env.get("R2_BUCKET");
  if (!account || !keyId || !secret || !bucket) return json({ error: "storage_not_configured" }, 503);

  const r2 = new AwsClient({ accessKeyId: keyId, secretAccessKey: secret, service: "s3", region: "auto" });
  const path = pack.r2_key.split("/").map(encodeURIComponent).join("/");
  const url = new URL(`https://${account}.r2.cloudflarestorage.com/${bucket}/${path}`);
  url.searchParams.set("X-Amz-Expires", String(EXPIRES));
  const signed = await r2.sign(new Request(url, { method: "GET" }), { aws: { signQuery: true } });

  return json({ url: signed.url, expires_in: EXPIRES, title: pack.title, r2_key: pack.r2_key });
});

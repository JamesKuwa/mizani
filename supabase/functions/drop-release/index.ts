// Called by pg_cron every 5 minutes with Authorization: Bearer <CRON_SECRET>. For each drop whose release time has
// passed and isn't notified yet, sends one FCM push to topic "thursday-drop".
import { admin, b64url, env, fromB64, json } from "../_shared/util.ts";

async function fcmAccessToken(sa: { client_email: string; private_key: string }): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const enc = (o: unknown) => b64url(new TextEncoder().encode(JSON.stringify(o)));
  const unsigned = `${enc({ alg: "RS256", typ: "JWT" })}.${enc({
    iss: sa.client_email,
    scope: "https://www.googleapis.com/auth/firebase.messaging",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600,
  })}`;
  const pem = sa.private_key.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  const key = await crypto.subtle.importKey(
    "pkcs8", fromB64(pem), { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"],
  );
  const sig = new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(unsigned)));
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${unsigned}.${b64url(sig)}`,
    }),
  });
  const j = await r.json();
  if (!j.access_token) throw new Error("fcm_oauth_failed");
  return j.access_token;
}

Deno.serve(async (req) => {
  const auth = req.headers.get("Authorization") ?? "";
  if (auth !== `Bearer ${env("CRON_SECRET")}`) {
    return json({ error: "unauthorized" }, 401);
  }

  const db = admin();
  const { data: drops } = await db.from("flash_drops")
    .select("id,title,ends_at").lte("release_at", new Date().toISOString()).eq("notified", false);
  if (!drops?.length) return json({ sent: 0 });

  const saRaw = Deno.env.get("FCM_SERVICE_ACCOUNT");
  let sent = 0;
  for (const d of drops) {
    if (saRaw) {
      const sa = JSON.parse(saRaw);
      const token = await fcmAccessToken(sa);
      const r = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          message: {
            topic: "thursday-drop",
            notification: { title: "The Weekend Drop is live 🔥", body: d.title },
            data: { type: "drop", drop_id: d.id },
            android: { priority: "high" },
          },
        }),
      });
      if (!r.ok) {
        console.error("fcm", await r.text());
        continue;
      }
    }
    await db.from("flash_drops").update({ notified: true }).eq("id", d.id);
    sent++;
  }
  return json({ sent });
});

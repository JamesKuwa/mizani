import { darajaTimestamp, env } from "./util.ts";

const BASE = () =>
  Deno.env.get("DARAJA_ENV") === "production"
    ? "https://api.safaricom.co.ke"
    : "https://sandbox.safaricom.co.ke";

let cached: { token: string; exp: number } | null = null;

async function accessToken(): Promise<string> {
  if (cached && cached.exp > Date.now() + 30_000) return cached.token;
  const basic = btoa(`${env("DARAJA_CONSUMER_KEY")}:${env("DARAJA_CONSUMER_SECRET")}`);
  const r = await fetch(`${BASE()}/oauth/v1/generate?grant_type=client_credentials`, {
    headers: { Authorization: `Basic ${basic}` },
  });
  if (!r.ok) throw new Error(`daraja_oauth_${r.status}`);
  const j = await r.json();
  cached = { token: j.access_token, exp: Date.now() + Number(j.expires_in ?? 3599) * 1000 };
  return cached.token;
}

export interface StkResult {
  MerchantRequestID?: string;
  CheckoutRequestID?: string;
  ResponseCode?: string;
  ResponseDescription?: string;
  CustomerMessage?: string;
  errorCode?: string;
  errorMessage?: string;
}

/** Sends an STK Push. amountKes is whole shillings (Daraja takes integers only). */
export async function stkPush(opts: {
  phone: string;
  amountKes: number;
  accountRef: string;
  description: string;
}): Promise<StkResult> {
  const shortcode = env("DARAJA_SHORTCODE");
  const ts = darajaTimestamp();
  const password = btoa(`${shortcode}${env("DARAJA_PASSKEY")}${ts}`);
  const callback =
    `${env("SUPABASE_URL")}/functions/v1/mpesa-callback?t=${encodeURIComponent(env("MPESA_CALLBACK_TOKEN"))}`;
  const r = await fetch(`${BASE()}/mpesa/stkpush/v1/processrequest`, {
    method: "POST",
    headers: { Authorization: `Bearer ${await accessToken()}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      BusinessShortCode: shortcode,
      Password: password,
      Timestamp: ts,
      TransactionType: Deno.env.get("DARAJA_TXN_TYPE") ?? "CustomerPayBillOnline", // CustomerBuyGoodsOnline for Till
      Amount: Math.max(1, Math.ceil(opts.amountKes)),
      PartyA: opts.phone,
      PartyB: Deno.env.get("DARAJA_PARTY_B") ?? shortcode,
      PhoneNumber: opts.phone,
      CallBackURL: callback,
      AccountReference: opts.accountRef.slice(0, 12),
      TransactionDesc: opts.description.slice(0, 13),
    }),
  });
  return await r.json();
}

// Ed25519 signed offline vouchers.
// Token format:  base64url(JSON payload) + "." + base64url(signature)
// Scanners and the app verify with the PUBLIC key only — they can't forge.
import { b64url, env, fromB64 } from "./util.ts";

export interface VoucherPayload {
  v: 1;
  b: string; // booking id
  c: string; // short code (manual fallback)
  p: string; // pass id
  ve: string; // venue id
  d: string; // visit date YYYY-MM-DD
  g: number; // guests
  n: string; // holder name
  x: number; // expiry, unix seconds
}

let priv: CryptoKey | null = null;

async function privateKey(): Promise<CryptoKey> {
  if (priv) return priv;
  // VOUCHER_ED25519_PRIVATE_KEY = base64 PKCS8 (see scripts/gen-voucher-keys.ts)
  priv = await crypto.subtle.importKey(
    "pkcs8",
    fromB64(env("VOUCHER_ED25519_PRIVATE_KEY")),
    { name: "Ed25519" },
    false,
    ["sign"],
  );
  return priv;
}

export async function signVoucher(p: VoucherPayload): Promise<string> {
  const body = new TextEncoder().encode(JSON.stringify(p));
  const sig = new Uint8Array(await crypto.subtle.sign({ name: "Ed25519" }, await privateKey(), body));
  return `${b64url(body)}.${b64url(sig)}`;
}

export async function verifyVoucher(token: string, publicKeyB64: string): Promise<VoucherPayload | null> {
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const key = await crypto.subtle.importKey("raw", fromB64(publicKeyB64), { name: "Ed25519" }, false, ["verify"]);
  const ok = await crypto.subtle.verify({ name: "Ed25519" }, key, fromB64(sig), fromB64(body));
  if (!ok) return null;
  return JSON.parse(new TextDecoder().decode(fromB64(body)));
}

/** Voucher valid until 23:59:59 EAT on the visit date (+ 6h grace for late exits). */
export function voucherExpiry(visitDate: string): number {
  const endEat = Date.parse(`${visitDate}T23:59:59+03:00`);
  return Math.floor(endEat / 1000) + 6 * 3600;
}

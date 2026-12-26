// deno run scripts/gen-voucher-keys.ts
// Prints an Ed25519 key pair for offline vouchers.
//   VOUCHER_ED25519_PRIVATE_KEY → Supabase Edge Function secret ONLY (never in the app or web)
//   VOUCHER_ED25519_PUBLIC_KEY  → Supabase secret + safe to ship in app/scanner
const kp = await crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"]) as CryptoKeyPair;
const b64 = (b: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(b)));
console.log("VOUCHER_ED25519_PRIVATE_KEY=" + b64(await crypto.subtle.exportKey("pkcs8", kp.privateKey)));
console.log("VOUCHER_ED25519_PUBLIC_KEY=" + b64(await crypto.subtle.exportKey("raw", kp.publicKey)));

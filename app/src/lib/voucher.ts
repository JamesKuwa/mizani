import * as ed from '@noble/ed25519';
import { sha512 } from '@noble/hashes/sha2.js';
import type { VoucherPayload } from './types';

// Hermes has no WebCrypto, so give noble a synchronous SHA-512 and verify with the sync API.
ed.hashes.sha512 = sha512;

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const LOOKUP = (() => {
  const t = new Int16Array(128).fill(-1);
  for (let i = 0; i < ALPHABET.length; i++) t[ALPHABET.charCodeAt(i)] = i;
  t['-'.charCodeAt(0)] = 62;
  t['_'.charCodeAt(0)] = 63;
  return t;
})();

/** base64 or base64url → bytes (no atob needed). */
export function fromB64(s: string): Uint8Array {
  const clean = s.replace(/[=\s]/g, '');
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let buf = 0;
  let bits = 0;
  let o = 0;
  for (let i = 0; i < clean.length; i++) {
    const v = LOOKUP[clean.charCodeAt(i)] ?? -1;
    if (v < 0) throw new Error('bad_base64');
    buf = (buf << 6) | v;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out[o++] = (buf >> bits) & 0xff;
    }
  }
  return out.subarray(0, o);
}

function utf8(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; ) {
    const b = bytes[i++]!;
    if (b < 0x80) s += String.fromCharCode(b);
    else if (b < 0xe0) s += String.fromCharCode(((b & 0x1f) << 6) | (bytes[i++]! & 0x3f));
    else if (b < 0xf0) s += String.fromCharCode(((b & 0x0f) << 12) | ((bytes[i++]! & 0x3f) << 6) | (bytes[i++]! & 0x3f));
    else {
      const cp = (((b & 0x07) << 18) | ((bytes[i++]! & 0x3f) << 12) | ((bytes[i++]! & 0x3f) << 6) | (bytes[i++]! & 0x3f)) - 0x10000;
      s += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 0x3ff));
    }
  }
  return s;
}

export type VerifyResult = { ok: true; payload: VoucherPayload } | { ok: false; reason: 'no_key' | 'bad_format' | 'bad_signature' };

/**
 * Verify a voucher offline. Token = base64url(JSON payload) + "." + base64url(Ed25519 signature),
 * signed by the voucher Edge Function. Only the public key is ever on the phone.
 */
export function verifyVoucher(token: string, publicKeyB64: string | null): VerifyResult {
  if (!publicKeyB64) return { ok: false, reason: 'no_key' };
  const parts = token.split('.');
  if (parts.length !== 2) return { ok: false, reason: 'bad_format' };
  try {
    const body = fromB64(parts[0]!);
    const sig = fromB64(parts[1]!);
    const pub = fromB64(publicKeyB64);
    if (!ed.verify(sig, body, pub)) return { ok: false, reason: 'bad_signature' };
    return { ok: true, payload: JSON.parse(utf8(body)) as VoucherPayload };
  } catch {
    return { ok: false, reason: 'bad_format' };
  }
}

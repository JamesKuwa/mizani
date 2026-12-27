import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as api from './api';
import { supabase } from './supabase';
import { verifyVoucher, type VerifyResult } from './voucher';

/**
 * Offline Trip Wallet. For every confirmed booking we fetch the signed voucher once and keep it,
 * with the venue details needed on the day, in AsyncStorage. The QR is drawn from the stored token
 * and checked against the cached Ed25519 public key, so the wallet opens with zero signal.
 */
export type WalletPass = {
  bookingId: string;
  token: string;
  shortCode: string;
  venueId: string;
  venueName: string;
  passTitle: string;
  visitDate: string;
  holder: string;
  guests: number;
  gatePhone: string | null;
  emergencyPhone: string | null;
  roadNotes: string | null;
  lat: number | null;
  lng: number | null;
  savedAt: string;
};

const K_PASSES = 'mizani.wallet.passes.v1';
const K_PUB = 'mizani.wallet.pubkey.v1';
const K_SYNC = 'mizani.wallet.syncedAt.v1';

export async function loadPasses(): Promise<WalletPass[]> {
  const raw = await AsyncStorage.getItem(K_PASSES);
  return raw ? (JSON.parse(raw) as WalletPass[]) : [];
}
export async function loadPublicKey(): Promise<string | null> {
  return AsyncStorage.getItem(K_PUB);
}

/** Pull vouchers for confirmed bookings and drop ones that were redeemed or cancelled. Needs signal. */
export async function syncWallet(): Promise<WalletPass[]> {
  try {
    await AsyncStorage.setItem(K_PUB, await api.voucherPublicKey());
  } catch {
    /* keep the cached key */
  }
  const { data } = await supabase.auth.getSession();
  if (!data.session) return loadPasses();
  const bookings = await api.myBookings();
  const existing = new Map((await loadPasses()).map((p) => [p.bookingId, p]));
  const confirmed = bookings.filter((b) => b.status === 'confirmed');
  for (const b of confirmed) {
    const have = existing.get(b.id);
    if (have && have.lat != null) continue;
    try {
      const v = have ? { token: have.token, short_code: have.shortCode, payload: { n: have.holder } } : await api.voucher(b.id);
      let pt: { lat: number; lng: number } | null = null;
      try {
        pt = await api.venuePoint(b.venue_id);
      } catch {
        /* no coordinates yet */
      }
      existing.set(b.id, {
        bookingId: b.id,
        token: v.token,
        shortCode: v.short_code,
        venueId: b.venue_id,
        venueName: b.venues?.name ?? '',
        passTitle: b.passes?.title ?? '',
        visitDate: b.visit_date,
        holder: v.payload.n ?? '',
        guests: b.guests,
        gatePhone: b.venues?.gate_phone ?? null,
        emergencyPhone: b.venues?.emergency_phone ?? null,
        roadNotes: b.venues?.road_notes ?? null,
        lat: pt?.lat ?? null,
        lng: pt?.lng ?? null,
        savedAt: new Date().toISOString(),
      });
    } catch {
      /* try again on the next sync */
    }
  }
  const keep = new Set(confirmed.map((b) => b.id));
  const kept = [...existing.values()].filter((p) => keep.has(p.bookingId)).sort((a, b) => a.visitDate.localeCompare(b.visitDate));
  await AsyncStorage.setItem(K_PASSES, JSON.stringify(kept));
  await AsyncStorage.setItem(K_SYNC, new Date().toISOString());
  return kept;
}

export async function clearWallet() {
  await AsyncStorage.multiRemove([K_PASSES, K_SYNC]);
}

type WalletCtx = {
  passes: WalletPass[];
  publicKey: string | null;
  syncing: boolean;
  syncedAt: string | null;
  error: string | null;
  sync: () => Promise<void>;
  verify: (token: string) => VerifyResult;
};
const Ctx = createContext<WalletCtx | null>(null);

export function WalletProvider({ children }: { children: React.ReactNode }) {
  const [passes, setPasses] = useState<WalletPass[]>([]);
  const [publicKey, setPublicKey] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncedAt, setSyncedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const readLocal = useCallback(async () => {
    setPasses(await loadPasses());
    setPublicKey(await loadPublicKey());
    setSyncedAt(await AsyncStorage.getItem(K_SYNC));
  }, []);

  const sync = useCallback(async () => {
    setSyncing(true);
    setError(null);
    try {
      setPasses(await syncWallet());
    } catch {
      setError('Offline: showing the passes saved on this phone.');
    } finally {
      await readLocal();
      setSyncing(false);
    }
  }, [readLocal]);

  useEffect(() => {
    readLocal().then(sync);
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_IN') sync();
      if (event === 'SIGNED_OUT') clearWallet().then(readLocal);
    });
    return () => sub.subscription.unsubscribe();
  }, [readLocal, sync]);

  const value = useMemo<WalletCtx>(
    () => ({ passes, publicKey, syncing, syncedAt, error, sync, verify: (t: string) => verifyVoucher(t, publicKey) }),
    [passes, publicKey, syncing, syncedAt, error, sync],
  );
  return React.createElement(Ctx.Provider, { value }, children);
}

export function useWallet() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useWallet outside WalletProvider');
  return v;
}

import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Share, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Confetti } from '../components/Confetti';
import { DateCalendar } from '../components/DateCalendar';
import { Field } from '../components/Field';
import { MpesaBadge, PayStatus, type PayStep } from '../components/PayStatus';
import { SignInPanel } from '../components/SignInPanel';
import { Card, Display, haptic, IconButton, PillButton, Segmented, Skeleton, Stepper, Txt } from '../components/ui';
import { WEB_BASE_URL } from '../config';
import * as api from '../lib/api';
import { useAuth } from '../lib/auth';
import { fmtLong, kes, normalizeKePhone, usdToKesCents } from '../lib/format';
import { friendlyError } from '../lib/supabase';
import type { Booking, InventoryDay, Pass, Tier, Venue } from '../lib/types';
import { useWallet } from '../lib/wallet';
import { colors, radii } from '../theme';

type Mode = 'solo' | 'split';
const SPLIT_FEE_BPS = 500; // open_split adds 5% (supabase/migrations/…002_booking_functions.sql)
const POLL_MS = 3000;
const POLL_MAX = 40; // ~2 minutes, as in the Flutter app

export default function Checkout() {
  const params = useLocalSearchParams<{ passId: string; venueId: string; tier?: Tier; dropId?: string; date?: string; discountBps?: string }>();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const auth = useAuth();
  const wallet = useWallet();
  const tier: Tier = params.tier === 'non_resident' ? 'non_resident' : 'resident';
  const dropId = params.dropId || null;
  const discountBps = Number(params.discountBps ?? 0) || 0;

  const [venue, setVenue] = useState<Venue | null>(null);
  const [pass, setPass] = useState<Pass | null>(null);
  const [fx, setFx] = useState<number | null>(null);
  const [days, setDays] = useState<InventoryDay[] | null>(null);
  const [date, setDate] = useState<string | null>(params.date ?? null);
  const [guests, setGuests] = useState(1);
  const [holder, setHolder] = useState('');
  const [phone, setPhone] = useState('');
  const [mode, setMode] = useState<Mode>('solo');
  const [friends, setFriends] = useState<string[]>(['']);
  const [step, setStep] = useState<PayStep>('idle');
  const [note, setNote] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [splitLink, setSplitLink] = useState<string | null>(null);
  const [paid, setPaid] = useState<Booking | null>(null);
  const booking = useRef<Booking | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    api
      .venue(params.venueId)
      .then((v) => {
        setVenue(v);
        const p = v.passes.find((x) => x.id === params.passId) ?? null;
        setPass(p);
        if (p) setGuests(p.min_guests);
      })
      .catch((e) => setFormError(friendlyError(e)));
    api.usdKes().then(setFx).catch(() => {});
    if (!params.date)
      api
        .availability(params.passId)
        .then(setDays)
        .catch(() => setDays([]));
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [params.venueId, params.passId, params.date]);

  useEffect(() => {
    if (auth.name && !holder) setHolder(auth.name);
  }, [auth.name, holder]);

  // Price shown before the hold. The server (create_booking / price_pass_kes) is the source of truth;
  // after the hold we show the booking's own totals.
  const unit = pass ? (tier === 'resident' ? pass.price_resident_kes : pass.price_nonres_usd != null && fx ? usdToKesCents(pass.price_nonres_usd, fx) : null) : null;
  const subtotal = unit == null ? null : unit - Math.floor((unit * discountBps) / 10000);
  const fee = subtotal != null && mode === 'split' ? Math.floor((subtotal * SPLIT_FEE_BPS) / 10000) : 0;
  const total = subtotal == null ? null : subtotal + fee;

  const poll = useCallback(
    (paymentId: string, b: Booking, tick = 0) => {
      timer.current = setTimeout(async () => {
        try {
          const s = await api.paymentStatus(paymentId);
          if (s === 'success') {
            haptic.success();
            setNote('Saving your offline pass…');
            await wallet.sync();
            setPaid(b);
            setStep('success');
            return;
          }
          if (s === 'failed' || s === 'cancelled' || s === 'timeout') {
            haptic.error();
            setError(s === 'cancelled' ? 'You cancelled the M-Pesa prompt.' : s === 'timeout' ? 'The M-Pesa prompt timed out. Try again and enter your PIN within a minute.' : 'M-Pesa declined the payment. Check your balance and try again.');
            setStep('error');
            return;
          }
          if (tick === 2) setStep('confirming');
        } catch {
          /* flaky network: keep polling */
        }
        if (tick + 1 >= POLL_MAX) {
          setError('We didn’t hear back from M-Pesa yet. If money left your account, your pass will appear in Wallet within a few minutes.');
          setStep('error');
          return;
        }
        poll(paymentId, b, tick + 1);
      }, POLL_MS);
    },
    [wallet],
  );

  const pay = async () => {
    setFormError(null);
    setError(null);
    if (!pass || !venue) return;
    if (!date) return setFormError('Pick a visit date.');
    const msisdn = normalizeKePhone(phone);
    if (!msisdn) return setFormError('Enter your Safaricom M-Pesa number, like 0712 345 678.');
    let friendPhones: string[] = [];
    if (mode === 'split') {
      friendPhones = friends.map((f) => f.trim()).filter(Boolean);
      if (!friendPhones.length) return setFormError('Add at least one friend’s M-Pesa number.');
      const bad = friendPhones.find((f) => !normalizeKePhone(f));
      if (bad) return setFormError(`“${bad}” isn’t a Kenyan mobile number.`);
    }
    setStep('holding');
    setNote(undefined);
    try {
      // Reuse a hold that is still open (e.g. after a declined prompt), otherwise hold a new spot.
      let b = booking.current;
      const stillHeld = b && b.status === 'held' && b.hold_expires_at && new Date(b.hold_expires_at).getTime() > Date.now() + 15_000;
      if (!b || !stillHeld || mode === 'split') {
        b = await api.createBooking({ passId: pass.id, visitDate: date, guests, tier, mode, dropId, holderName: holder.trim() || null });
        booking.current = b;
      }
      if (mode === 'split') {
        const phones = [msisdn, ...friendPhones.map((f) => normalizeKePhone(f)!)];
        const n = phones.length;
        const base = Math.floor(b.total_kes / n);
        const shares = phones.map((p, i) => ({ phone: '+' + p, name: i === 0 ? holder.trim() || 'Me' : `Friend ${i}`, share_kes: i === 0 ? base + (b!.total_kes - base * n) : base }));
        const code = await api.openSplit(b.id, shares);
        const link = `${WEB_BASE_URL}/split/${code}`;
        setSplitLink(link);
        haptic.success();
        setStep('success');
        Share.share({ message: `Join our ${venue.name} trip on Mizani. Pay your share by M-Pesa before the link expires (6 hours): ${link}` }).catch(() => {});
        return;
      }
      setStep('prompt');
      const r = await api.stkPush(b.id, msisdn);
      setNote(`Enter your M-Pesa PIN to pay ${r.amount_kes ? `KSh ${r.amount_kes.toLocaleString('en-KE')}` : kes(b.total_kes + b.fees_kes)} to Mizani.`);
      poll(r.payment_id, b);
    } catch (e) {
      haptic.error();
      setError(friendlyError(e));
      setStep('error');
    }
  };

  // ── signed out: brand sign-in inline ──
  if (auth.status === 'signedOut')
    return (
      <Shell title="Checkout" insets={insets}>
        <View style={{ padding: 20 }}>
          <SignInPanel reason="Sign in to hold your spot. It takes a few seconds, and your pass stays in your Wallet even with no signal." />
        </View>
      </Shell>
    );

  if (step !== 'idle')
    return (
      <Shell title={step === 'success' ? '' : 'Paying'} insets={insets} closable={step === 'error' || step === 'success'}>
        <PayStatus
          step={step}
          note={note}
          error={error}
          onCancel={() => {
            booking.current = null; // details may change; an unused hold expires on its own
            setStep('idle');
          }}
          onRetry={pay}
          success={
            splitLink ? (
              <View style={{ alignItems: 'center', gap: 10, alignSelf: 'stretch' }}>
                <Display size={28} style={{ textAlign: 'center' }}>
                  Split started
                </Display>
                <Txt color={colors.ink2} style={{ textAlign: 'center' }}>
                  Everyone pays their share by M-Pesa within 6 hours. Your pass lands in Wallet as soon as the last share is in.
                </Txt>
                <Card style={{ alignSelf: 'stretch', backgroundColor: colors.blushSoft }}>
                  <Txt w="semibold" selectable>
                    {splitLink}
                  </Txt>
                </Card>
                <PillButton title="Share the link" variant="primary" icon="share-social" onPress={() => Share.share({ message: splitLink })} style={{ alignSelf: 'stretch' }} />
                <PillButton title="Done" variant="ghost" onPress={() => router.replace('/wallet')} />
              </View>
            ) : (
              <View style={{ alignItems: 'center', gap: 10, alignSelf: 'stretch' }}>
                <Display size={30} style={{ textAlign: 'center' }}>
                  You’re going to {venue?.name}!
                </Display>
                <Txt color={colors.ink2} style={{ textAlign: 'center' }}>
                  {paid ? `${fmtLong(paid.visit_date)} · ${paid.guests} ${paid.guests === 1 ? 'guest' : 'guests'} · code ${paid.short_code}` : ''}
                  {'\n'}Your pass is in Wallet and opens with no signal.
                </Txt>
                <PillButton title="Open Trip Wallet" variant="primary" iconRight="wallet" onPress={() => router.replace('/wallet')} style={{ alignSelf: 'stretch', marginTop: 8 }} />
              </View>
            )
          }
        />
        {step === 'success' && !splitLink ? <Confetti /> : null}
      </Shell>
    );

  return (
    <Shell title="Checkout" insets={insets}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 140, gap: 22 }}>
          {!venue || !pass ? (
            formError ? (
              <Txt color={colors.danger}>{formError}</Txt>
            ) : (
              <Skeleton style={{ height: 90 }} />
            )
          ) : (
            <Animated.View entering={FadeInDown.springify()}>
              <Txt w="semibold" size={13} color={colors.primary} style={{ letterSpacing: 1 }}>
                {dropId ? 'WEEKEND DROP' : tier === 'resident' ? 'RESIDENT RATE' : 'NON-RESIDENT RATE'}
              </Txt>
              <Display size={28} style={{ marginTop: 4 }}>
                {venue.name}
              </Display>
              <Txt color={colors.ink2}>{pass.title}</Txt>
            </Animated.View>
          )}

          <Section title="When">
            {params.date ? (
              <Card>
                <Txt w="semibold">{fmtLong(params.date)}</Txt>
                <Txt size={13} color={colors.muted}>
                  Drop deals are for this date only.
                </Txt>
              </Card>
            ) : days === null ? (
              <Skeleton style={{ height: 260 }} />
            ) : days.length === 0 ? (
              <Card>
                <Txt w="semibold">No open dates yet</Txt>
                <Txt size={14} color={colors.ink2}>
                  The venue hasn’t opened dates for this pass. Check back soon.
                </Txt>
              </Card>
            ) : (
              <Card style={{ paddingHorizontal: 8 }}>
                <DateCalendar value={date} onChange={setDate} days={days.map((d) => ({ visit_date: d.visit_date, left: d.capacity - d.held - d.sold }))} width={width - 56} />
              </Card>
            )}
          </Section>

          {pass ? (
            <Section title="Who">
              <Card style={{ gap: 14 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <View>
                    <Txt w="semibold">Guests</Txt>
                    <Txt size={13} color={colors.muted}>
                      {pass.min_guests === pass.max_guests ? `This pass is for ${pass.max_guests}` : `${pass.min_guests} to ${pass.max_guests} on this pass`}
                    </Txt>
                  </View>
                  <Stepper value={guests} onChange={setGuests} min={pass.min_guests} max={pass.max_guests} />
                </View>
                <Field label="Name on the pass" icon="person-outline" value={holder} onChangeText={setHolder} autoComplete="name" placeholder="As on your ID" />
              </Card>
            </Section>
          ) : null}

          <Section title="Pay">
            <View style={{ gap: 12 }}>
              <MpesaBadge />
              <Field label="Your M-Pesa number" icon="call-outline" value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" textContentType="telephoneNumber" placeholder="0712 345 678" />
              {pass?.group_eligible && !dropId ? (
                <>
                  <Segmented
                    options={[
                      { value: 'solo' as Mode, label: 'Pay it all' },
                      { value: 'split' as Mode, label: 'Split with friends' },
                    ]}
                    value={mode}
                    onChange={setMode}
                  />
                  {mode === 'split' ? (
                    <Animated.View entering={FadeIn} style={{ gap: 10 }}>
                      <Txt size={13} color={colors.ink2}>
                        Everyone pays an equal share plus a 5% split fee, by M-Pesa, within 6 hours. You get a link to share.
                      </Txt>
                      {friends.map((f, i) => (
                        <Field
                          key={i}
                          label={`Friend ${i + 1}’s M-Pesa number`}
                          icon="person-add-outline"
                          value={f}
                          keyboardType="phone-pad"
                          onChangeText={(t) => setFriends((cur) => cur.map((x, j) => (j === i ? t : x)))}
                          placeholder="07XX XXX XXX"
                        />
                      ))}
                      {friends.length < 9 ? <PillButton title="Add a friend" small variant="outline" icon="add" onPress={() => setFriends((c) => [...c, ''])} style={{ alignSelf: 'flex-start' }} /> : null}
                    </Animated.View>
                  ) : null}
                </>
              ) : null}
            </View>
          </Section>

          {formError && venue ? (
            <Animated.View entering={FadeInDown} style={{ backgroundColor: '#FBE6E3', borderRadius: radii.md, padding: 14, flexDirection: 'row', gap: 8 }}>
              <Ionicons name="alert-circle" size={18} color={colors.danger} />
              <Txt size={14} style={{ flex: 1 }}>
                {formError}
              </Txt>
            </Animated.View>
          ) : null}
        </ScrollView>

        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 14, paddingBottom: Math.max(insets.bottom, 14) + 4, backgroundColor: colors.card, borderTopLeftRadius: radii.lg, borderTopRightRadius: radii.lg, flexDirection: 'row', alignItems: 'center', gap: 14, boxShadow: '0px -6px 20px rgba(58,30,16,0.10)' }}>
          <View style={{ flex: 1 }}>
            <Txt size={12} color={colors.muted}>
              {mode === 'split' ? 'Total incl. 5% split fee' : 'Total'}
            </Txt>
            <Txt w="bold" size={20}>
              {total == null ? '—' : kes(total)}
            </Txt>
            {tier === 'non_resident' ? (
              <Txt size={11} color={colors.muted}>
                Final KES amount set when we hold your spot
              </Txt>
            ) : null}
          </View>
          <PillButton title={mode === 'split' ? 'Start split' : 'Pay with M-Pesa'} variant="primary" disabled={!pass || total == null} onPress={pay} style={{ flex: 1.2 }} />
        </View>
      </KeyboardAvoidingView>
    </Shell>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 10 }}>
      <Txt w="semibold" size={13} color={colors.muted} style={{ letterSpacing: 1 }}>
        {title.toUpperCase()}
      </Txt>
      {children}
    </View>
  );
}

function Shell({ title, children, insets, closable = true }: { title: string; children: React.ReactNode; insets: { top: number }; closable?: boolean }) {
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ paddingTop: insets.top + 6, paddingHorizontal: 16, paddingBottom: 6, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        {closable ? <IconButton name="close" label="Close" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} /> : <View style={{ width: 44, height: 44 }} />}
        <Txt w="semibold" size={17}>
          {title}
        </Txt>
      </View>
      {children}
    </View>
  );
}

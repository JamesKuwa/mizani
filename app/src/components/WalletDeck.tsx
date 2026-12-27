import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { memo, useCallback, useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import { daysUntil, fmtLong } from '../lib/format';
import type { VerifyResult } from '../lib/voucher';
import type { WalletPass } from '../lib/wallet';
import { colors } from '../theme';
import { Glass } from './Glass';
import { haptic, PressScale, SPRING, SPRING_SOFT } from './motion';
import { QR } from './QR';
import { Txt } from './ui';

/*
 * Wallet-style stack of passes, adapted from the Travel Journal's TripDeck. Collapsed, each card
 * peeks out under the next; tapping one lifts it to full height (QR, backup code, gate details)
 * and the rest pile up underneath. All motion is translate/scale on the UI thread.
 */
const CARD_H = 196;
const PEEK = 84;
const EXP_H = 620;
const PILE_GAP = 18;
const PILE_STEP = 12;
const PILE_SHOW = 64;

const TONES: readonly (readonly [string, string])[] = [
  [colors.primary, colors.primaryDeep],
  [colors.ocean, '#14525A'],
  [colors.acacia, '#2C4E35'],
  [colors.dark2, colors.dark],
];

export function WalletDeck({ passes, verify }: { passes: WalletPass[]; verify: (token: string) => VerifyResult }) {
  const [selected, setSelected] = useState<string | null>(passes.length === 1 ? passes[0]!.bookingId : null);
  const n = passes.length;
  const selIndex = passes.findIndex((p) => p.bookingId === selected);
  const expanded = selIndex >= 0;
  const deckH = expanded ? EXP_H + PILE_GAP + Math.max(0, n - 2) * PILE_STEP + (n > 1 ? PILE_SHOW : 0) : Math.max(0, n - 1) * PEEK + CARD_H;
  const toggle = useCallback((id: string) => {
    haptic.tap();
    setSelected((cur) => (cur === id ? null : id));
  }, []);
  // A page-coloured curtain hides the part of the pile that hangs below the deck and springs with it.
  const bottom = useSharedValue(deckH);
  useEffect(() => {
    bottom.set(withSpring(deckH, SPRING_SOFT));
  }, [deckH, bottom]);
  const curtain = useAnimatedStyle(() => ({ transform: [{ translateY: bottom.value }] }));
  return (
    <View style={{ marginHorizontal: 16, height: deckH }}>
      {passes.map((p, i) => {
        let top: number;
        let pileIndex = -1;
        if (!expanded) top = i * PEEK;
        else if (i === selIndex) top = 0;
        else {
          pileIndex = i < selIndex ? i : i - 1;
          top = EXP_H + PILE_GAP + pileIndex * PILE_STEP;
        }
        return (
          <PassCard
            key={p.bookingId}
            pass={p}
            index={i}
            top={top}
            scale={pileIndex >= 0 ? 0.92 + Math.min(pileIndex, 4) * 0.012 : 1}
            selected={i === selIndex}
            onToggle={toggle}
            verify={verify}
          />
        );
      })}
      <Animated.View style={[{ position: 'absolute', left: -16, right: -16, top: 0, height: EXP_H + 80, backgroundColor: colors.bg }, curtain]} />
    </View>
  );
}

const PassCard = memo(function PassCard({
  pass,
  index,
  top,
  scale,
  selected,
  onToggle,
  verify,
}: {
  pass: WalletPass;
  index: number;
  top: number;
  scale: number;
  selected: boolean;
  onToggle: (id: string) => void;
  verify: (token: string) => VerifyResult;
}) {
  const reduced = useReducedMotion();
  const y = useSharedValue(top + (reduced ? 0 : 40));
  const sc = useSharedValue(scale);
  const reveal = useSharedValue(selected ? 1 : 0);
  const appear = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    y.set(withSpring(top, SPRING));
    sc.set(withSpring(scale, SPRING));
    reveal.set(withSpring(selected ? 1 : 0, SPRING_SOFT));
  }, [top, scale, selected, y, sc, reveal]);
  useEffect(() => {
    appear.set(withSpring(1, { ...SPRING_SOFT, stiffness: 120 }));
  }, [appear]);
  const a = useAnimatedStyle(() => ({
    opacity: Math.min(1, appear.value * 1.6),
    transform: [{ translateY: y.value + (1 - appear.value) * (30 + index * 26) }, { scale: sc.value }],
  }));
  const detail = useAnimatedStyle(() => ({ opacity: reveal.value, transform: [{ translateY: (1 - reveal.value) * 24 }] }));

  const tone = TONES[index % TONES.length]!;
  const days = daysUntil(pass.visitDate);
  const when = days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : days > 1 ? `In ${days} days` : 'Past';
  const check = selected ? verify(pass.token) : null;

  return (
    <Animated.View
      style={[
        { position: 'absolute', left: 0, right: 0, top: 0, height: EXP_H, borderRadius: 26, boxShadow: '0px -2px 18px rgba(58,30,16,0.16), 0px 10px 26px rgba(58,30,16,0.16)' },
        a,
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${pass.venueName}, ${fmtLong(pass.visitDate)}. ${selected ? 'Tap to close' : 'Tap to show the QR code'}`}
        onPress={() => onToggle(pass.bookingId)}
        style={{ flex: 1, borderRadius: 26, overflow: 'hidden' }}
      >
        <LinearGradient colors={tone} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        {/* ticket notches */}
        <View style={{ position: 'absolute', left: -12, top: 150, width: 24, height: 24, borderRadius: 12, backgroundColor: colors.bg }} />
        <View style={{ position: 'absolute', right: -12, top: 150, width: 24, height: 24, borderRadius: 12, backgroundColor: colors.bg }} />

        <View style={{ padding: 18, height: 150 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Txt w="bold" size={12} color="rgba(255,255,255,0.8)" style={{ letterSpacing: 1.4 }}>
              MIZANI PASS
            </Txt>
            <Glass radius={999} tone="clear" elevated={false} style={{ paddingHorizontal: 10, height: 26, justifyContent: 'center' }}>
              <Txt w="semibold" size={12} color="#fff">
                {when}
              </Txt>
            </Glass>
          </View>
          <Txt w="bold" size={23} color="#fff" numberOfLines={1} style={{ marginTop: 10, letterSpacing: -0.4 }}>
            {pass.venueName}
          </Txt>
          <Txt w="medium" size={14} color="rgba(255,255,255,0.86)" numberOfLines={1} style={{ marginTop: 2 }}>
            {pass.passTitle} · {fmtLong(pass.visitDate)}
          </Txt>
          <Txt w="medium" size={13} color="rgba(255,255,255,0.7)" style={{ marginTop: 6 }}>
            {pass.guests} {pass.guests === 1 ? 'guest' : 'guests'} · {pass.holder}
          </Txt>
        </View>
        <View style={{ marginHorizontal: 18, borderTopWidth: 1.5, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.35)' }} />

        <Animated.View pointerEvents={selected ? 'box-none' : 'none'} style={[{ padding: 18, alignItems: 'center' }, detail]}>
          {selected ? (
            <>
              <View style={{ backgroundColor: '#fff', borderRadius: 20, padding: 10 }}>
                <QR value={pass.token} size={220} />
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 }}>
                <Ionicons name={check?.ok ? 'shield-checkmark' : 'alert-circle'} size={15} color="#fff" />
                <Txt w="semibold" size={13} color="#fff">
                  {check?.ok ? 'Signature verified on this phone' : check?.reason === 'no_key' ? 'Open once with signal to verify' : 'Couldn’t verify: sync again'}
                </Txt>
              </View>
              <Txt size={12} color="rgba(255,255,255,0.75)" style={{ marginTop: 10 }}>
                No scanner? Give the gate this backup code
              </Txt>
              <Txt w="bold" size={26} color="#fff" style={{ letterSpacing: 5, marginTop: 2 }} selectable>
                {pass.shortCode}
              </Txt>
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
                {pass.gatePhone ? <Action icon="call" label="Call gate" onPress={() => Linking.openURL(`tel:${pass.gatePhone}`)} /> : null}
                {pass.lat != null && pass.lng != null ? (
                  <Action icon="navigate" label="Directions" onPress={() => Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${pass.lat},${pass.lng}&travelmode=driving`)} />
                ) : null}
                {pass.emergencyPhone ? <Action icon="medkit" label="Emergency" onPress={() => Linking.openURL(`tel:${pass.emergencyPhone}`)} /> : null}
              </View>
              {pass.roadNotes ? (
                <Txt size={12.5} color="rgba(255,255,255,0.82)" numberOfLines={3} style={{ marginTop: 12, textAlign: 'center', lineHeight: 18 }}>
                  Last mile: {pass.roadNotes}
                </Txt>
              ) : null}
            </>
          ) : null}
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
});

function Action({ icon, label, onPress }: { icon: React.ComponentProps<typeof Ionicons>['name']; label: string; onPress: () => void }) {
  return (
    <PressScale onPress={onPress} accessibilityLabel={label}>
      <Glass radius={999} tone="clear" elevated={false} style={{ height: 40, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Ionicons name={icon} size={16} color="#fff" />
        <Txt w="semibold" size={13} color="#fff">
          {label}
        </Txt>
      </Glass>
    </PressScale>
  );
}

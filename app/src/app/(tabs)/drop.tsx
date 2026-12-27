import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FadeUp } from '../../components/motion';
import { Card, Display, PillButton, Skeleton, Txt } from '../../components/ui';
import * as api from '../../lib/api';
import { countdownParts, fmtLong, kes, nextDropAt } from '../../lib/format';
import type { DropItem } from '../../lib/types';
import { colors, fonts, radii, REGIONS } from '../../theme';

/** Thursday Weekend Drop: countdown to Thu 12:00 Nairobi time, then the live deals with what's left. */
export default function Drop() {
  const insets = useSafeAreaInsets();
  const [now, setNow] = useState(Date.now());
  const [items, setItems] = useState<DropItem[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const load = useCallback(async () => {
    try {
      setItems(await api.liveDrops());
    } catch {
      setItems((cur) => cur ?? []);
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const target = nextDropAt(now);
  const c = countdownParts(target - now);
  const pad = (n: number) => `${n}`.padStart(2, '0');

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: 16, paddingBottom: insets.bottom + 130, gap: 16 }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          tintColor={colors.primary}
          colors={[colors.primary]}
          onRefresh={async () => {
            setRefreshing(true);
            await load();
            setRefreshing(false);
          }}
        />
      }
    >
      <View style={{ borderRadius: radii.xl, overflow: 'hidden' }}>
        <LinearGradient colors={[colors.dark, colors.primaryDeep, colors.primary]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ padding: 22, paddingTop: 26 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Ionicons name="flash" size={16} color={colors.accent} />
            <Txt w="bold" size={12} color={colors.accent} style={{ letterSpacing: 1.6 }}>
              THE WEEKEND DROP
            </Txt>
          </View>
          <Display size={30} color={colors.cream} style={{ marginTop: 10 }}>
            Every Thursday at noon.
          </Display>
          <Txt color="rgba(246,239,227,0.85)" style={{ marginTop: 6 }}>
            A handful of passes for the coming weekend, at up to 60% off, while they last.
          </Txt>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 20 }} accessible accessibilityLabel={`Next drop in ${c.d} days ${c.h} hours ${c.m} minutes`}>
            {[
              [c.d, 'days'],
              [c.h, 'hrs'],
              [c.m, 'min'],
              [c.s, 'sec'],
            ].map(([v, l]) => (
              <View key={l as string} style={{ flex: 1, backgroundColor: 'rgba(246,239,227,0.12)', borderRadius: 16, paddingVertical: 10, alignItems: 'center', borderWidth: 1, borderColor: 'rgba(246,239,227,0.18)' }}>
                <Text style={{ fontFamily: fonts.poster, fontSize: 34, color: colors.cream, lineHeight: 40 }}>{pad(v as number)}</Text>
                <Txt size={11} w="semibold" color="rgba(246,239,227,0.7)" style={{ letterSpacing: 1 }}>
                  {(l as string).toUpperCase()}
                </Txt>
              </View>
            ))}
          </View>
          <Txt size={12} color="rgba(246,239,227,0.7)" style={{ marginTop: 12 }}>
            Next drop: {fmtLong(new Date(target + 3 * 3600_000).toISOString().slice(0, 10))}, 12:00 Nairobi time
          </Txt>
        </LinearGradient>
      </View>

      <Display size={24} style={{ marginTop: 6 }}>
        Live now
      </Display>
      {items === null ? (
        <Skeleton style={{ height: 150 }} />
      ) : items.length === 0 ? (
        <Animated.View entering={FadeIn}>
          <Card style={{ alignItems: 'center', gap: 8, paddingVertical: 28 }}>
            <Ionicons name="time-outline" size={34} color={colors.muted} />
            <Txt w="semibold" size={16}>
              No live deals right now
            </Txt>
            <Txt size={14} color={colors.ink2} style={{ textAlign: 'center' }}>
              The next drop opens Thursday at noon. Pull down to refresh when the timer hits zero.
            </Txt>
          </Card>
        </Animated.View>
      ) : (
        items.map((d, i) => <DropCard key={`${d.drop_id}:${d.pass_id}:${d.visit_date}`} d={d} i={i} />)
      )}
    </ScrollView>
  );
}

function DropCard({ d, i }: { d: DropItem; i: number }) {
  const base = d.passes.price_resident_kes;
  const price = base - Math.floor((base * d.discount_bps) / 10000);
  const left = d.quantity - d.claimed;
  const region = REGIONS.find((r) => r.slug === d.passes.venues?.region_slug)?.name;
  return (
    <FadeUp index={i}>
      <Card style={{ gap: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ backgroundColor: colors.accent, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
            <Txt w="bold" size={12}>
              −{Math.round(d.discount_bps / 100)}%
            </Txt>
          </View>
          <Txt w="semibold" size={13} color={left > 0 ? colors.primary : colors.muted}>
            {left > 0 ? `${left} left` : 'Sold out'}
          </Txt>
        </View>
        <Txt w="bold" size={18} style={{ marginTop: 4 }}>
          {d.passes.venues?.name ?? ''}
        </Txt>
        <Txt size={14} color={colors.ink2}>
          {d.passes.title} · {fmtLong(d.visit_date)}
          {region ? ` · ${region}` : ''}
        </Txt>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 4 }}>
          <Txt w="bold" size={20} color={colors.primary}>
            {kes(price)}
          </Txt>
          <Txt size={14} color={colors.muted} style={{ textDecorationLine: 'line-through' }}>
            {kes(base)}
          </Txt>
          <Txt size={12} color={colors.muted}>
            resident rate
          </Txt>
        </View>
        <PillButton
          title={left > 0 ? 'Grab it' : 'Sold out'}
          variant="primary"
          iconRight="flash"
          disabled={left <= 0}
          onPress={() =>
            router.push({ pathname: '/checkout', params: { passId: d.pass_id, venueId: d.passes.venue_id, tier: 'resident', dropId: d.drop_id, date: d.visit_date, discountBps: String(d.discount_bps) } })
          }
          style={{ marginTop: 8 }}
        />
      </Card>
    </FadeUp>
  );
}

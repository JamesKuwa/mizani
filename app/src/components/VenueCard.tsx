import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import React, { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { mediaUrl } from '../config';
import { driveLabel, kes } from '../lib/format';
import type { FeedVenue } from '../lib/types';
import { BUDGETS, colors, REGIONS, VIBES } from '../theme';
import { Cover } from './Cover';
import { Glass } from './Glass';
import { FadeUp, PressScale } from './motion';
import { Txt } from './ui';

export const VenueCard = memo(function VenueCard({ v, index }: { v: FeedVenue; index: number }) {
  const region = REGIONS.find((r) => r.slug === v.region_slug)?.name ?? v.region_slug;
  const budget = BUDGETS.find((b) => b.id === v.budget)?.label;
  const vibes = v.vibes.map((id) => VIBES.find((x) => x.id === id)?.label ?? id).slice(0, 2);
  return (
    <FadeUp index={index} style={{ marginHorizontal: 16, marginBottom: 18 }}>
      <PressScale
        scale={0.975}
        accessibilityRole="button"
        accessibilityLabel={`${v.name}, ${region}, ${driveLabel(v.drive_minutes)}`}
        onPress={() => router.push({ pathname: '/venue/[id]', params: { id: v.id } })}
        style={{ height: 380, borderRadius: 28, overflow: 'hidden', backgroundColor: colors.dark2, boxShadow: '0px 12px 28px rgba(58,30,16,0.18)' }}
      >
        <Cover uri={mediaUrl(v.thumb_key)} region={v.region_slug} style={StyleSheet.absoluteFill} />
        <LinearGradient colors={['rgba(27,17,12,0.25)', 'rgba(27,17,12,0)', 'rgba(27,17,12,0.75)']} locations={[0, 0.35, 1]} style={StyleSheet.absoluteFill} />
        <View style={{ position: 'absolute', top: 12, left: 12, right: 12, flexDirection: 'row', justifyContent: 'space-between' }}>
          <Glass radius={999} tone="clear" elevated={false} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, height: 34 }}>
            <Ionicons name="car-outline" size={15} color="#fff" />
            <Txt w="semibold" size={13} color="#fff">
              {driveLabel(v.drive_minutes)}
            </Txt>
          </Glass>
          {budget ? (
            <Glass radius={999} tone="clear" elevated={false} style={{ justifyContent: 'center', paddingHorizontal: 12, height: 34 }}>
              <Txt w="semibold" size={13} color="#fff">
                {budget}
              </Txt>
            </Glass>
          ) : null}
        </View>
        <View style={{ position: 'absolute', left: 18, right: 18, bottom: 18 }}>
          <Txt w="medium" size={13} color="rgba(255,255,255,0.85)" style={{ letterSpacing: 0.6 }}>
            {region.toUpperCase()}
          </Txt>
          <Txt w="bold" size={26} color="#fff" numberOfLines={2} style={{ marginTop: 2, letterSpacing: -0.5 }}>
            {v.name}
          </Txt>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 10, gap: 8, flexWrap: 'wrap' }}>
            {v.from_price_kes != null ? (
              <View style={{ backgroundColor: colors.accent, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 }}>
                <Txt w="bold" size={13}>
                  From {kes(v.from_price_kes)}
                </Txt>
              </View>
            ) : null}
            {vibes.map((x) => (
              <View key={x} style={{ borderRadius: 999, paddingHorizontal: 11, paddingVertical: 5, borderWidth: 1, borderColor: 'rgba(255,255,255,0.55)' }}>
                <Txt w="medium" size={12.5} color="#fff">
                  {x}
                </Txt>
              </View>
            ))}
          </View>
        </View>
      </PressScale>
    </FadeUp>
  );
});

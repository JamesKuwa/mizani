import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Linking, View } from 'react-native';
import Animated, { FadeInDown, useAnimatedScrollHandler, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MizaniMap } from '../../components/MapView';
import { ParallaxHero } from '../../components/ParallaxHero';
import { FadeUp } from '../../components/motion';
import { Card, Display, IconButton, PillButton, Segmented, Skeleton, Txt, type IconName } from '../../components/ui';
import { mediaUrl } from '../../config';
import * as api from '../../lib/api';
import { driveLabel, kes, titleCase, usd, usdToKesCents } from '../../lib/format';
import { friendlyError } from '../../lib/supabase';
import type { FeedVenue, Pass, Tier, Venue } from '../../lib/types';
import { BUDGETS, colors, radii, REGIONS, shadow, VIBES } from '../../theme';

const HERO = 420;
const ROAD: Record<string, string> = { saloon: 'Any saloon car', suv: 'SUV recommended', four_by_four: '4x4 needed' };

export default function VenueScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const [venue, setVenue] = useState<Venue | null>(null);
  const [fx, setFx] = useState<number | null>(null);
  const [pt, setPt] = useState<{ lat: number; lng: number; drives: { origin: string; minutes: number }[] } | null>(null);
  const [route, setRoute] = useState<{ km: number; minutes: number; line: [number, number][]; origin: string } | null>(null);
  const [thumb, setThumb] = useState<string | null>(null);
  const [tier, setTier] = useState<Tier>('resident');
  const [error, setError] = useState<string | null>(null);
  const y = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    y.value = e.contentOffset.y;
  });

  useEffect(() => {
    if (!id) return;
    api.venue(id).then(setVenue).catch((e) => setError(friendlyError(e)));
    api.usdKes().then(setFx).catch(() => {});
    api
      .feed({ origin: 'nairobi' })
      .then((rows: FeedVenue[]) => setThumb(mediaUrl(rows.find((r) => r.id === id)?.thumb_key)))
      .catch(() => {});
    api
      .venuePoint(id)
      .then(async (p) => {
        setPt(p);
        if (!p) return;
        // Route from the nearer origin city (shortest listed drive), as the Flutter app did.
        const origin = [...p.drives].sort((a, b) => a.minutes - b.minutes)[0]?.origin ?? 'nairobi';
        const from = api.ORIGIN_POINTS[origin] ?? api.ORIGIN_POINTS.nairobi!;
        try {
          const r = await api.drivingRoute(from, p);
          setRoute({ ...r, origin });
        } catch {
          /* map still shows the pin */
        }
      })
      .catch(() => {});
  }, [id]);

  if (error)
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', padding: 30, gap: 12 }}>
        <Ionicons name="trail-sign-outline" size={42} color={colors.muted} />
        <Display size={26} style={{ textAlign: 'center' }}>
          This getaway isn’t available
        </Display>
        <Txt color={colors.ink2} style={{ textAlign: 'center' }}>
          {error}
        </Txt>
        <PillButton title="Back" variant="dark" onPress={() => router.back()} />
      </View>
    );

  const region = venue ? (REGIONS.find((r) => r.slug === venue.region_slug)?.name ?? venue.region_slug) : '';
  const directions = () => pt && Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${pt.lat},${pt.lng}&travelmode=driving`);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Animated.ScrollView onScroll={onScroll} scrollEventThrottle={16} contentContainerStyle={{ paddingBottom: insets.bottom + 40 }} showsVerticalScrollIndicator={false}>
        <ParallaxHero uri={thumb} region={venue?.region_slug} height={HERO} scrollY={y}>
          <View style={{ position: 'absolute', left: 20, right: 20, bottom: 34 }}>
            <Txt w="semibold" size={13} color="rgba(255,255,255,0.85)" style={{ letterSpacing: 1 }}>
              {region.toUpperCase()}
            </Txt>
            {venue ? (
              <Display size={36} color="#fff" style={{ marginTop: 4 }}>
                {venue.name}
              </Display>
            ) : (
              <Skeleton style={{ height: 40, width: 240, marginTop: 6, opacity: 0.4 }} />
            )}
          </View>
        </ParallaxHero>

        <View style={{ marginTop: -22, borderTopLeftRadius: radii.xl, borderTopRightRadius: radii.xl, backgroundColor: colors.bg, paddingTop: 22, paddingHorizontal: 20 }}>
          {!venue ? (
            <View style={{ gap: 12 }}>
              <Skeleton style={{ height: 18, width: '80%' }} />
              <Skeleton style={{ height: 18, width: '60%' }} />
              <Skeleton style={{ height: 160, marginTop: 10 }} />
            </View>
          ) : (
            <>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {pt?.drives
                  .slice()
                  .sort((a, b) => a.minutes - b.minutes)
                  .map((d) => <Tag key={d.origin} icon="car-outline" label={`${driveLabel(d.minutes)} from ${titleCase(d.origin)}`} />)}
                <Tag icon="pricetag-outline" label={BUDGETS.find((b) => b.id === venue.budget)?.label ?? venue.budget} />
                {venue.vibes.map((v) => (
                  <Tag key={v} label={VIBES.find((x) => x.id === v)?.label ?? titleCase(v)} />
                ))}
              </View>
              {venue.description ? (
                <Animated.View entering={FadeInDown.springify()}>
                  <Txt size={16} color={colors.ink2} style={{ marginTop: 16, lineHeight: 24 }}>
                    {venue.description}
                  </Txt>
                </Animated.View>
              ) : null}

              <Display size={24} style={{ marginTop: 28, marginBottom: 12 }}>
                Passes
              </Display>
              <Segmented
                options={[
                  { value: 'resident' as Tier, label: 'Resident · KES' },
                  { value: 'non_resident' as Tier, label: 'Non-resident · USD' },
                ]}
                value={tier}
                onChange={setTier}
              />
              <Txt size={12.5} color={colors.muted} style={{ marginTop: 8 }}>
                {tier === 'resident' ? 'For Kenyan citizens and residents (and EAC citizens where the venue allows). Pay from a Kenyan M-Pesa line.' : `Charged in KES at today’s rate${fx ? ` (1 USD ≈ KSh ${fx.toFixed(2)})` : ''}.`}
              </Txt>
              <View style={{ gap: 12, marginTop: 14 }}>
                {venue.passes.length === 0 ? (
                  <Card>
                    <Txt color={colors.ink2}>No passes on sale right now.</Txt>
                  </Card>
                ) : (
                  venue.passes.map((p, i) => <PassCard key={p.id} p={p} i={i} tier={tier} fx={fx} venue={venue} />)
                )}
              </View>

              <Display size={24} style={{ marginTop: 30, marginBottom: 12 }}>
                Road notes
              </Display>
              <Card style={{ gap: 14 }}>
                <Fact icon="car-sport-outline" label="Vehicle" value={ROAD[venue.road] ?? titleCase(venue.road)} />
                <Fact icon="git-branch-outline" label="Last mile" value={venue.road_notes} />
                <Fact icon="cellular-outline" label="Signal" value={venue.signal_safaricom != null || venue.signal_airtel != null ? `Safaricom ${venue.signal_safaricom ?? '?'}/5 · Airtel ${venue.signal_airtel ?? '?'}/5` : null} />
                <Fact icon="car-outline" label="Parking" value={venue.parking_notes} />
                <Fact icon="sunny-outline" label="Best season" value={venue.best_season} />
                {venue.gate_phone ? <Fact icon="call-outline" label="Gate" value={venue.gate_phone} onPress={() => Linking.openURL(`tel:${venue.gate_phone}`)} /> : null}
              </Card>

              {pt ? (
                <>
                  <Display size={24} style={{ marginTop: 30, marginBottom: 12 }}>
                    Getting there
                  </Display>
                  <View style={[{ borderRadius: radii.lg, overflow: 'hidden', backgroundColor: colors.card }, shadow]}>
                    <MizaniMap
                      points={[{ id: venue.id, lat: pt.lat, lng: pt.lng, label: venue.name, kind: 'pin' }]}
                      line={route?.line}
                      fit
                      style={{ height: 240 }}
                    />
                    <View style={{ flexDirection: 'row', alignItems: 'center', padding: 14, gap: 12 }}>
                      <View style={{ flex: 1 }}>
                        <Txt w="semibold">{route ? `${Math.round(route.km)} km from ${titleCase(route.origin)}` : venue.address || region}</Txt>
                        <Txt size={13} color={colors.muted}>
                          {route ? `About ${driveLabel(route.minutes)} without traffic` : 'Route loads when you have signal'}
                        </Txt>
                      </View>
                      <PillButton title="Directions" small variant="primary" icon="navigate" onPress={directions} />
                    </View>
                  </View>
                </>
              ) : null}
            </>
          )}
        </View>
      </Animated.ScrollView>
      <View style={{ position: 'absolute', top: insets.top + 8, left: 16 }}>
        <IconButton name="chevron-back" glass label="Back" onPress={() => router.back()} />
      </View>
    </View>
  );
}

function Tag({ icon, label }: { icon?: IconName; label: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: colors.card, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7, borderWidth: 1, borderColor: colors.line }}>
      {icon ? <Ionicons name={icon} size={14} color={colors.primary} /> : null}
      <Txt w="medium" size={13}>
        {label}
      </Txt>
    </View>
  );
}

function Fact({ icon, label, value, onPress }: { icon: IconName; label: string; value: string | null | undefined; onPress?: () => void }) {
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: colors.blushSoft, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={icon} size={17} color={colors.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Txt w="semibold" size={13} color={colors.muted}>
          {label}
        </Txt>
        <Txt size={15} color={value ? colors.ink : colors.muted} onPress={onPress} style={onPress ? { textDecorationLine: 'underline' } : undefined}>
          {value || 'Not confirmed yet'}
        </Txt>
      </View>
    </View>
  );
}

function PassCard({ p, i, tier, fx, venue }: { p: Pass; i: number; tier: Tier; fx: number | null; venue: Venue }) {
  const nonres = tier === 'non_resident';
  const available = !nonres || (p.price_nonres_usd != null && fx != null);
  const price = !nonres ? kes(p.price_resident_kes) : p.price_nonres_usd == null ? 'Residents only' : usd(p.price_nonres_usd);
  const approx = nonres && p.price_nonres_usd != null && fx ? `≈ ${kes(usdToKesCents(p.price_nonres_usd, fx))}` : null;
  const inc = (yes: boolean, label: string) => (
    <View key={label} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <Ionicons name={yes ? 'checkmark-circle' : 'close-circle'} size={15} color={yes ? colors.success : colors.muted} />
      <Txt size={13} color={yes ? colors.ink : colors.muted}>
        {label}
      </Txt>
    </View>
  );
  return (
    <FadeUp index={i}>
      <Card style={[{ gap: 8 }, shadow]}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Txt w="bold" size={17}>
              {p.title}
            </Txt>
            <Txt size={13} color={colors.muted}>
              {titleCase(p.kind)} · {p.min_guests === p.max_guests ? p.max_guests : `${p.min_guests}–${p.max_guests}`} guests{p.group_eligible ? ' · Split-pay OK' : ''}
            </Txt>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Txt w="bold" size={18} color={colors.primary}>
              {price}
            </Txt>
            {approx ? (
              <Txt size={12} color={colors.muted}>
                {approx}
              </Txt>
            ) : null}
          </View>
        </View>
        {p.description ? (
          <Txt size={14} color={colors.ink2}>
            {p.description}
          </Txt>
        ) : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {inc(p.includes_gate_fees, 'Gate fees')}
          {inc(p.includes_meals, 'Meals')}
          {inc(p.includes_activities, 'Activities')}
        </View>
        {p.inclusions.length ? (
          <Txt size={13} color={colors.ink2}>
            Includes: {p.inclusions.join(', ')}
          </Txt>
        ) : null}
        {p.exclusions.length ? (
          <Txt size={13} color={colors.muted}>
            Not included: {p.exclusions.join(', ')}
          </Txt>
        ) : null}
        <PillButton
          title={available ? 'Book this pass' : nonres && p.price_nonres_usd != null ? 'Rate unavailable offline' : 'Residents only'}
          variant="primary"
          iconRight="arrow-forward"
          disabled={!available}
          onPress={() => router.push({ pathname: '/checkout', params: { passId: p.id, venueId: venue.id, tier } })}
          style={{ marginTop: 6 }}
        />
      </Card>
    </FadeUp>
  );
}

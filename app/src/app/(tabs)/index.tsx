import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { FlatList, RefreshControl, ScrollView, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Cover } from '../../components/Cover';
import { Sheet } from '../../components/Sheet';
import { VenueCard } from '../../components/VenueCard';
import { Chip, Display, IconButton, Logo, PillButton, Segmented, Skeleton, Txt } from '../../components/ui';
import * as api from '../../lib/api';
import { friendlyError } from '../../lib/supabase';
import type { FeedVenue } from '../../lib/types';
import { BUDGETS, colors, ORIGINS, radii, REGIONS, VIBES } from '../../theme';

type Origin = 'nairobi' | 'mombasa';

export default function Discover() {
  const insets = useSafeAreaInsets();
  const [origin, setOrigin] = useState<Origin>('nairobi');
  const [region, setRegion] = useState<string | null>(null);
  const [vibe, setVibe] = useState<string | null>(null);
  const [budget, setBudget] = useState<string | null>(null);
  const [rows, setRows] = useState<FeedVenue[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      setRows(await api.feed({ origin, region, vibe, budget }));
    } catch (e) {
      setRows([]);
      setError(friendlyError(e));
    }
  }, [origin, region, vibe, budget]);

  useEffect(() => {
    setRows(null);
    load();
  }, [load]);

  const extra = (vibe ? 1 : 0) + (budget ? 1 : 0);
  const anyFilter = !!(region || vibe || budget);
  const clear = () => {
    setRegion(null);
    setVibe(null);
    setBudget(null);
  };

  const header = (
    <View style={{ paddingTop: insets.top + 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20 }}>
        <Logo size={30} />
        <IconButton name="options-outline" label="Filters" onPress={() => setFiltersOpen(true)} />
        {extra ? (
          <View pointerEvents="none" style={{ position: 'absolute', right: 16, top: -2, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
            <Txt w="bold" size={11} color="#fff">
              {extra}
            </Txt>
          </View>
        ) : null}
      </View>
      <Animated.View entering={FadeInDown.springify()} style={{ paddingHorizontal: 20, marginTop: 16 }}>
        <Display size={36}>Weekends worth{'\n'}the drive.</Display>
        <Txt color={colors.ink2} style={{ marginTop: 6 }}>
          Verified getaways, honest road notes, M-Pesa in one tap.
        </Txt>
      </Animated.View>
      <View style={{ paddingHorizontal: 20, marginTop: 18 }}>
        <Segmented options={ORIGINS.map((o) => ({ value: o.slug as Origin, label: `From ${o.name}` }))} value={origin} onChange={setOrigin} />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 20, paddingVertical: 16 }}>
        <Chip label="All Kenya" icon="globe-outline" active={!region} onPress={() => setRegion(null)} />
        {REGIONS.map((r) => (
          <Chip key={r.slug} label={r.name} active={region === r.slug} onPress={() => setRegion(region === r.slug ? null : r.slug)} />
        ))}
      </ScrollView>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <FlatList
        data={rows ?? []}
        keyExtractor={(v) => `${v.id}:${v.origin_slug}`}
        renderItem={({ item, index }) => <VenueCard v={item} index={index} />}
        ListHeaderComponent={header}
        ListEmptyComponent={
          rows === null ? (
            <View style={{ paddingHorizontal: 16, gap: 18 }}>
              <Skeleton style={{ height: 380, borderRadius: 28 }} />
              <Skeleton style={{ height: 380, borderRadius: 28 }} />
            </View>
          ) : (
            <EmptyFeed error={error} filtered={anyFilter} onClear={clear} onRetry={load} />
          )
        }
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
        contentContainerStyle={{ paddingBottom: insets.bottom + 120 }}
        showsVerticalScrollIndicator={false}
        initialNumToRender={3}
        windowSize={5}
      />

      <Sheet
        visible={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        title="Filters"
        footer={
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <PillButton title="Clear" variant="light" onPress={clear} style={{ flex: 1 }} />
            <PillButton title="Show getaways" variant="primary" onPress={() => setFiltersOpen(false)} style={{ flex: 2 }} />
          </View>
        }
      >
        <ScrollView contentContainerStyle={{ padding: 20, gap: 10 }}>
          <Txt w="semibold" size={16}>
            Vibe
          </Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {VIBES.map((v) => (
              <Chip key={v.id} label={v.label} icon={v.icon} active={vibe === v.id} onPress={() => setVibe(vibe === v.id ? null : v.id)} />
            ))}
          </View>
          <Txt w="semibold" size={16} style={{ marginTop: 14 }}>
            Budget per pass
          </Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {BUDGETS.map((b) => (
              <Chip key={b.id} label={b.label} active={budget === b.id} onPress={() => setBudget(budget === b.id ? null : b.id)} />
            ))}
          </View>
          <Txt w="semibold" size={16} style={{ marginTop: 14 }}>
            Region
          </Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {REGIONS.map((r) => (
              <Chip key={r.slug} label={r.name} active={region === r.slug} onPress={() => setRegion(region === r.slug ? null : r.slug)} />
            ))}
          </View>
        </ScrollView>
      </Sheet>
    </View>
  );
}

/**
 * Venues go live only after they sign, are filmed and their prices are verified, so the feed can be
 * empty. Say so plainly instead of padding it with sample places.
 */
function EmptyFeed({ error, filtered, onClear, onRetry }: { error: string | null; filtered: boolean; onClear: () => void; onRetry: () => void }) {
  if (error) {
    return (
      <Animated.View entering={FadeIn} style={{ alignItems: 'center', padding: 32, gap: 10 }}>
        <Ionicons name="cloud-offline-outline" size={40} color={colors.muted} />
        <Display size={24} style={{ textAlign: 'center' }}>
          Can’t reach Mizani
        </Display>
        <Txt color={colors.ink2} style={{ textAlign: 'center' }}>
          {error}
        </Txt>
        <PillButton title="Try again" variant="primary" icon="refresh" onPress={onRetry} style={{ marginTop: 6 }} />
      </Animated.View>
    );
  }
  if (filtered) {
    return (
      <Animated.View entering={FadeIn} style={{ alignItems: 'center', padding: 32, gap: 10 }}>
        <Ionicons name="funnel-outline" size={36} color={colors.muted} />
        <Display size={24} style={{ textAlign: 'center' }}>
          Nothing matches yet
        </Display>
        <Txt color={colors.ink2} style={{ textAlign: 'center' }}>
          No live getaways fit those filters. Widen the search or check back after Thursday’s drop.
        </Txt>
        <PillButton title="Clear filters" variant="dark" onPress={onClear} style={{ marginTop: 6 }} />
      </Animated.View>
    );
  }
  return (
    <Animated.View entering={FadeInDown.springify()} style={{ marginHorizontal: 16, borderRadius: radii.xl, overflow: 'hidden', backgroundColor: colors.card }}>
      <Cover region="rift" style={{ height: 190 }} />
      <View style={{ padding: 22, gap: 10 }}>
        <Txt w="bold" size={12} color={colors.primary} style={{ letterSpacing: 1.4 }}>
          FIRST GETAWAYS ON THE WAY
        </Txt>
        <Display size={26}>We list a place only after we’ve checked it.</Display>
        <Txt color={colors.ink2} style={{ lineHeight: 21 }}>
          Every venue signs with us, gets filmed and has its resident and non-resident prices confirmed before it shows up here. The first ones go live soon.
        </Txt>
        <View style={{ gap: 8, marginTop: 4 }}>
          {[
            ['videocam-outline', '15-second real footage, no stock photos'],
            ['car-outline', 'Drive time and last-mile road notes'],
            ['phone-portrait-outline', 'Pay with M-Pesa, split with friends'],
            ['qr-code-outline', 'Pass works offline at the gate'],
          ].map(([icon, label]) => (
            <View key={label} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: colors.blushSoft, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name={icon as 'car-outline'} size={16} color={colors.primary} />
              </View>
              <Txt size={14}>{label}</Txt>
            </View>
          ))}
        </View>
        <PillButton title="See the Weekend Drop" variant="primary" iconRight="flash" onPress={() => router.push('/drop')} style={{ marginTop: 10 }} />
      </View>
    </Animated.View>
  );
}

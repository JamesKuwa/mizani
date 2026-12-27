import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback } from 'react';
import { RefreshControl, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CompactHeader, LargeTitle, useLargeTitle } from '../../components/LargeTitle';
import { WalletDeck } from '../../components/WalletDeck';
import { Empty, Txt } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { useWallet } from '../../lib/wallet';
import { colors } from '../../theme';

export default function Wallet() {
  const insets = useSafeAreaInsets();
  const auth = useAuth();
  const w = useWallet();
  const { y, onScroll } = useLargeTitle();

  useFocusEffect(
    useCallback(() => {
      if (auth.status === 'signedIn') w.sync();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [auth.status]),
  );

  const synced = w.syncedAt ? new Date(w.syncedAt) : null;
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingTop: insets.top + 10, paddingBottom: insets.bottom + 140 }}
        refreshControl={<RefreshControl refreshing={w.syncing} onRefresh={w.sync} tintColor={colors.primary} colors={[colors.primary]} />}
      >
        <View style={{ paddingHorizontal: 20, marginBottom: 18 }}>
          <LargeTitle y={y} title="Trip Wallet" eyebrow="WORKS OFFLINE" />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 }}>
            <Ionicons name={w.error ? 'cloud-offline-outline' : 'shield-checkmark-outline'} size={14} color={w.error ? colors.muted : colors.success} />
            <Txt size={13} color={colors.muted}>
              {w.error ?? (synced ? `Saved on this phone · updated ${synced.toLocaleDateString('en-KE', { day: 'numeric', month: 'short' })} ${synced.toLocaleTimeString('en-KE', { hour: '2-digit', minute: '2-digit' })}` : 'Passes are saved on this phone')}
            </Txt>
          </View>
        </View>

        {w.passes.length ? (
          <WalletDeck passes={w.passes} verify={w.verify} />
        ) : auth.status === 'signedOut' ? (
          <Empty icon="wallet-outline" title="Your passes live here" body="Sign in and book a getaway. Your QR pass is saved on this phone, so it opens at the gate even with no signal." action="Sign in" onAction={() => router.push('/me')} />
        ) : (
          <Empty icon="ticket-outline" title="No passes yet" body="When you book, your signed QR pass, backup code and gate details land here and stay available offline." action="Find a getaway" onAction={() => router.push('/')} />
        )}
        {w.passes.length ? (
          <Txt size={12} color={colors.muted} style={{ textAlign: 'center', marginTop: 18, paddingHorizontal: 30 }}>
            Tap a pass to show its QR. Keep your phone brightness up at the gate.
          </Txt>
        ) : null}
      </Animated.ScrollView>
      <CompactHeader y={y} title="Trip Wallet" />
    </View>
  );
}

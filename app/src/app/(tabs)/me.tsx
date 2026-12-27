import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import * as WebBrowser from 'expo-web-browser';
import React, { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CompactHeader, LargeTitle, useLargeTitle } from '../../components/LargeTitle';
import { SignInPanel } from '../../components/SignInPanel';
import { Avatar, Bouncy, Display, Logo, Txt, type IconName } from '../../components/ui';
import { APP_NAME, PRIVACY_URL } from '../../config';
import * as api from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useWallet } from '../../lib/wallet';
import { colors, radii, shadow } from '../../theme';

function Row({ icon, label, sub, onPress, danger, busy }: { icon: IconName; label: string; sub?: string; onPress: () => void; danger?: boolean; busy?: boolean }) {
  return (
    <Bouncy scaleTo={0.98} disabled={busy} onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, paddingHorizontal: 16, minHeight: 64, opacity: busy ? 0.5 : 1 }}>
      <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: danger ? '#FBE6E3' : colors.bg, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={icon} size={20} color={danger ? colors.danger : colors.ink} />
      </View>
      <View style={{ flex: 1 }}>
        <Txt w="semibold" color={danger ? colors.danger : colors.ink}>
          {label}
        </Txt>
        {sub ? (
          <Txt size={13} color={colors.muted}>
            {sub}
          </Txt>
        ) : null}
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.muted} />
    </Bouncy>
  );
}

export default function Me() {
  const insets = useSafeAreaInsets();
  const auth = useAuth();
  const wallet = useWallet();
  const { y, onScroll } = useLargeTitle();
  const [busy, setBusy] = useState(false);

  const privacy = () => WebBrowser.openBrowserAsync(PRIVACY_URL).catch(() => {});

  const signOut = () =>
    Alert.alert('Sign out?', 'Passes saved on this phone are removed when you sign out. Sign back in to get them again.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => auth.signOut() },
    ]);

  const deleteAccount = () =>
    Alert.alert(
      'Delete your account?',
      'Your name, phone and sign-in are erased. Payment records are kept as the law requires, without your name. You can’t delete while you have an upcoming booking.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setBusy(true);
            try {
              await api.deleteAccount();
              await auth.signOut();
              Alert.alert('Account deleted', 'Your Mizani account has been deleted.');
            } catch (e) {
              Alert.alert('Couldn’t delete your account', (e as Error).message);
            } finally {
              setBusy(false);
            }
          },
        },
      ],
    );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <Animated.ScrollView onScroll={onScroll} scrollEventThrottle={16} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: insets.top + 10, paddingHorizontal: 20, paddingBottom: insets.bottom + 140 }}>
          {auth.status === 'signedIn' ? (
            <>
              <LargeTitle y={y} title="Me" />
              <Animated.View entering={FadeInDown.springify()} style={[{ backgroundColor: colors.card, borderRadius: radii.xl, padding: 20, marginTop: 14, alignItems: 'center' }, shadow]}>
                <Avatar name={auth.name ?? auth.email} size={84} />
                <Display size={26} style={{ marginTop: 12, textAlign: 'center' }}>
                  {auth.name || 'Mizani traveller'}
                </Display>
                <Txt color={colors.muted}>{auth.email}</Txt>
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                  <View style={{ backgroundColor: colors.blushSoft, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 }}>
                    <Txt w="semibold" size={12} color={colors.primary}>
                      {wallet.passes.length} {wallet.passes.length === 1 ? 'pass' : 'passes'} saved offline
                    </Txt>
                  </View>
                </View>
              </Animated.View>
              <View style={{ backgroundColor: colors.card, borderRadius: radii.xl, marginTop: 14, overflow: 'hidden' }}>
                <Row icon="shield-outline" label="Privacy policy" sub="What we keep and why" onPress={privacy} />
                <Row icon="log-out-outline" label="Sign out" onPress={signOut} />
              </View>
              <View style={{ backgroundColor: colors.card, borderRadius: radii.xl, marginTop: 14, overflow: 'hidden' }}>
                <Row icon="trash-outline" label="Delete my account" sub="Erase your personal data" danger busy={busy} onPress={deleteAccount} />
              </View>
            </>
          ) : auth.status === 'signedOut' ? (
            <>
              <SignInPanel />
              <View style={{ backgroundColor: colors.card, borderRadius: radii.xl, marginTop: 18, overflow: 'hidden' }}>
                <Row icon="shield-outline" label="Privacy policy" onPress={privacy} />
              </View>
            </>
          ) : null}
          <View style={{ alignItems: 'center', marginTop: 28, gap: 8, opacity: 0.8 }}>
            <Logo size={18} />
            <Txt size={12} color={colors.muted}>
              {APP_NAME} v{Constants.expoConfig?.version ?? '0.7.0'} · Made in Kenya
            </Txt>
          </View>
        </Animated.ScrollView>
      </KeyboardAvoidingView>
      {auth.status === 'signedIn' ? <CompactHeader y={y} title="Me" /> : null}
    </View>
  );
}

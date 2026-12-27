import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useAuth } from '../lib/auth';
import { colors, radii } from '../theme';
import { Field } from './Field';
import { Bouncy, haptic, Logo, PillButton, Txt } from './ui';

const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e.trim());

/** Brand header + Google + email magic link. Used on the Me tab and inline at checkout. */
export function SignInPanel({ reason }: { reason?: string }) {
  const auth = useAuth();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState<null | 'google' | 'link'>(null);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);

  const run = async (kind: 'google' | 'link', fn: () => Promise<void>) => {
    setError(null);
    setBusy(kind);
    try {
      await fn();
    } catch (e) {
      haptic.error();
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <View style={{ gap: 14 }}>
      <View style={{ borderRadius: radii.xl, overflow: 'hidden' }}>
        <LinearGradient colors={[colors.primary, colors.primaryDeep]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ padding: 24, paddingTop: 30, gap: 14 }}>
          <Logo size={34} onPrimary />
          <Txt w="medium" size={16} color={colors.cream} style={{ lineHeight: 23, opacity: 0.95 }}>
            {reason ?? 'Sign in to book passes, split with friends and keep your tickets offline.'}
          </Txt>
        </LinearGradient>
      </View>

      <Bouncy
        onPress={() => run('google', auth.signInWithGoogle)}
        accessibilityRole="button"
        accessibilityLabel="Continue with Google"
        style={{ height: 56, borderRadius: radii.pill, backgroundColor: colors.card, borderWidth: 1.5, borderColor: colors.line, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 }}
      >
        <Ionicons name="logo-google" size={20} color={colors.ink} />
        <Txt w="semibold" size={16}>
          {busy === 'google' ? 'Opening Google…' : 'Continue with Google'}
        </Txt>
      </Bouncy>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1, height: 1, backgroundColor: colors.line }} />
        <Txt size={13} color={colors.muted}>
          or with email
        </Txt>
        <View style={{ flex: 1, height: 1, backgroundColor: colors.line }} />
      </View>

      {sent ? (
        <Animated.View entering={FadeInDown.springify()} style={{ backgroundColor: colors.acaciaSoft, borderRadius: radii.md, padding: 16, gap: 4 }}>
          <Txt w="semibold">Check your inbox</Txt>
          <Txt size={14} color={colors.ink2}>
            We sent a sign-in link to {sent}. Open it on this phone and you’ll come straight back here.
          </Txt>
          <Txt size={14} w="semibold" color={colors.primary} onPress={() => setSent(null)} style={{ marginTop: 6 }}>
            Use a different email
          </Txt>
        </Animated.View>
      ) : (
        <>
          <Field label="Email" icon="mail-outline" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="emailAddress" placeholder="you@example.com" />
          <PillButton
            title="Email me a sign-in link"
            variant="dark"
            icon="sparkles-outline"
            loading={busy === 'link'}
            onPress={() =>
              run('link', async () => {
                if (!emailOk(email)) throw new Error('Enter a valid email address.');
                await auth.sendMagicLink(email);
                setSent(email.trim());
              })
            }
          />
        </>
      )}

      {error ? (
        <Animated.View entering={FadeInDown} style={{ backgroundColor: '#FBE6E3', borderRadius: radii.md, padding: 14, flexDirection: 'row', gap: 8 }}>
          <Ionicons name="alert-circle" size={18} color={colors.danger} />
          <Txt size={14} style={{ flex: 1 }}>
            {error}
          </Txt>
        </Animated.View>
      ) : null}
      <Txt size={12} color={colors.muted} style={{ textAlign: 'center' }}>
        Your M-Pesa number is asked for only at checkout.
      </Txt>
    </View>
  );
}

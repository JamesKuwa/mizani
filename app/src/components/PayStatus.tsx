import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { colors } from '../theme';
import { Display, PillButton, Txt } from './ui';

export type PayStep = 'idle' | 'holding' | 'prompt' | 'confirming' | 'success' | 'error';

/** Holding → STK prompt → confirming → success / error. Adapted from the Wildly app. */
export function PayStatus({ step, note, error, onRetry, onCancel, success }: { step: PayStep; note?: string; error?: string | null; onRetry?: () => void; onCancel?: () => void; success?: React.ReactNode }) {
  if (step === 'idle') return null;
  const busy = step === 'holding' || step === 'prompt' || step === 'confirming';
  const title = step === 'holding' ? 'Holding your spot…' : step === 'prompt' ? 'Check your phone' : 'Confirming with M-Pesa…';
  return (
    <Animated.View entering={FadeIn.duration(180)} style={{ paddingHorizontal: 24, paddingVertical: 28, alignItems: 'center', gap: 12, minHeight: 300, justifyContent: 'center' }} accessibilityLiveRegion="polite">
      {busy ? (
        <>
          {step === 'prompt' ? (
            <Animated.View entering={ZoomIn.springify()} style={{ width: 76, height: 76, borderRadius: 24, backgroundColor: '#3BAA35', alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="phone-portrait-outline" size={38} color="#fff" />
            </Animated.View>
          ) : (
            <ActivityIndicator size="large" color={colors.primary} />
          )}
          <Display size={24} style={{ textAlign: 'center' }}>
            {title}
          </Display>
          {note ? (
            <Txt color={colors.ink2} style={{ textAlign: 'center', lineHeight: 21 }}>
              {note}
            </Txt>
          ) : null}
        </>
      ) : step === 'success' ? (
        <>
          <Animated.View entering={ZoomIn.springify()}>
            <Ionicons name="checkmark-circle" size={84} color={colors.acacia} />
          </Animated.View>
          {success}
        </>
      ) : (
        <>
          <Ionicons name="alert-circle" size={72} color={colors.danger} />
          <Display size={24}>Payment didn’t go through</Display>
          <Txt color={colors.ink2} style={{ textAlign: 'center' }}>
            {error}
          </Txt>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 6, alignSelf: 'stretch' }}>
            <PillButton title="Change details" variant="light" onPress={onCancel} style={{ flex: 1 }} />
            <PillButton title="Try again" variant="primary" onPress={onRetry} style={{ flex: 1 }} />
          </View>
        </>
      )}
    </Animated.View>
  );
}

/** M-Pesa as the pay method (Wildly's PayMethods, cut to what Mizani takes). */
export function MpesaBadge() {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: 18, padding: 12, borderWidth: 2, borderColor: '#3BAA35' }}>
      <View style={{ width: 40, height: 40, borderRadius: 11, backgroundColor: '#3BAA35', alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name="phone-portrait" size={22} color="#fff" />
      </View>
      <View style={{ flex: 1 }}>
        <Txt w="bold" size={16}>
          M-Pesa
        </Txt>
        <Txt size={13} color={colors.ink2}>
          A prompt pops up on your phone. Enter your PIN to pay.
        </Txt>
      </View>
      <Ionicons name="checkmark-circle" size={22} color="#3BAA35" />
    </View>
  );
}

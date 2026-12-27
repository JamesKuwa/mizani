import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, { Extrapolation, interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../theme';
import { Display, Glass, Txt } from './ui';

/** Scroll position for a large-title screen. */
export function useLargeTitle() {
  const y = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    y.value = e.contentOffset.y;
  });
  return { y, onScroll };
}

/** iOS-style large title: stretches on overscroll, fades as it scrolls under the compact header. */
export function LargeTitle({ y, title, eyebrow }: { y: SharedValue<number>; title: string; eyebrow?: string }) {
  const a = useAnimatedStyle(() => ({
    opacity: interpolate(y.value, [0, 44], [1, 0], Extrapolation.CLAMP),
    transform: [{ scale: interpolate(y.value, [-120, 0], [1.12, 1], Extrapolation.CLAMP) }, { translateY: interpolate(y.value, [-120, 0], [6, 0], Extrapolation.CLAMP) }],
  }));
  return (
    <Animated.View style={[{ transformOrigin: 'left center' } as object, a]}>
      {eyebrow ? (
        <Txt w="medium" size={13} color={colors.muted} style={{ letterSpacing: 1 }}>
          {eyebrow}
        </Txt>
      ) : null}
      <Display size={40}>{title}</Display>
    </Animated.View>
  );
}

/** Compact frosted header that materialises once the large title scrolls away. */
export function CompactHeader({ y, title, right }: { y: SharedValue<number>; title: string; right?: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const bg = useAnimatedStyle(() => ({ opacity: interpolate(y.value, [24, 56], [0, 1], Extrapolation.CLAMP) }));
  const tt = useAnimatedStyle(() => ({
    opacity: interpolate(y.value, [40, 64], [0, 1], Extrapolation.CLAMP),
    transform: [{ translateY: interpolate(y.value, [40, 64], [8, 0], Extrapolation.CLAMP) }],
  }));
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: insets.top + 48 }}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, bg]}>
        <Glass radius={0} style={{ flex: 1, borderWidth: 0, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(0,0,0,0.1)', ...(Platform.OS === 'android' ? { backgroundColor: 'rgba(250,249,246,0.96)' } : null) }} />
      </Animated.View>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, right: 0, top: insets.top, height: 48, alignItems: 'center', justifyContent: 'center' }, tt]}>
        <Txt w="semibold" size={17}>
          {title}
        </Txt>
      </Animated.View>
      {right ? <View style={{ position: 'absolute', right: 16, top: insets.top + 4 }}>{right}</View> : null}
    </View>
  );
}

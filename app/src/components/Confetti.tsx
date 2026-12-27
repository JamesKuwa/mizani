import React, { useEffect, useMemo } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { colors } from '../theme';

const PALETTE = [colors.accent, colors.accentDeep, colors.ink, colors.ochre, '#FFFFFF', colors.clay];

function Piece({ i, w, h }: { i: number; w: number; h: number }) {
  const seed = useMemo(() => ({ x: Math.random() * w, drift: (Math.random() - 0.5) * 160, rot: 360 + Math.random() * 720, delay: Math.random() * 500, dur: 1800 + Math.random() * 1400, size: 7 + Math.random() * 8, round: i % 3 === 0 }), [i, w]);
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withDelay(seed.delay, withTiming(1, { duration: seed.dur, easing: Easing.out(Easing.quad) }));
  }, [t, seed]);
  const a = useAnimatedStyle(() => ({
    opacity: t.value < 0.85 ? 1 : (1 - t.value) / 0.15,
    transform: [{ translateX: seed.x + seed.drift * t.value }, { translateY: -40 + (h + 80) * t.value }, { rotate: `${seed.rot * t.value}deg` }],
  }));
  return <Animated.View style={[{ position: 'absolute', width: seed.size, height: seed.round ? seed.size : seed.size * 1.8, borderRadius: seed.round ? seed.size : 2, backgroundColor: PALETTE[i % PALETTE.length] }, a]} />;
}

/** One-shot confetti burst for booking confirmations. */
export function Confetti({ count = 70 }: { count?: number }) {
  const { width, height } = useWindowDimensions();
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {Array.from({ length: count }, (_, i) => (
        <Piece key={i} i={i} w={width} h={height} />
      ))}
    </View>
  );
}

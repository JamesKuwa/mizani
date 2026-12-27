import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Extrapolation, interpolate, useAnimatedStyle, useReducedMotion, type SharedValue } from 'react-native-reanimated';
import { Cover } from './Cover';

/**
 * Hero that moves at half speed while scrolling (parallax), stretches when pulled down past the
 * top, and fades its overlay as it scrolls away. From the Travel Journal app, using our Cover.
 */
export function ParallaxHero({
  uri,
  region,
  height,
  scrollY,
  children,
}: {
  uri?: string | null;
  region?: string | null;
  height: number;
  scrollY: SharedValue<number>;
  children?: React.ReactNode;
}) {
  const reduced = useReducedMotion();
  const imgStyle = useAnimatedStyle(() => {
    if (reduced) return { transform: [{ translateY: 0 }, { scale: 1 }] };
    const y = scrollY.value;
    if (y < 0) return { transform: [{ translateY: y / 2 }, { scale: 1 + -y / height }] };
    return { transform: [{ translateY: y * 0.5 }, { scale: 1 + Math.min(y, height) / height / 10 }] };
  });
  const overlayStyle = useAnimatedStyle(() => {
    if (reduced) return { opacity: 1, transform: [{ translateY: 0 }] };
    return {
      opacity: interpolate(scrollY.value, [0, height * 0.55], [1, 0], Extrapolation.CLAMP),
      transform: [{ translateY: interpolate(scrollY.value, [0, height], [0, height * 0.25], Extrapolation.CLAMP) }],
    };
  });
  return (
    <View style={{ height }}>
      <Animated.View style={[StyleSheet.absoluteFill, imgStyle]}>
        <Cover uri={uri} region={region} style={{ flex: 1 }} />
        <LinearGradient colors={['rgba(27,17,12,0.35)', 'rgba(27,17,12,0)', 'rgba(27,17,12,0.15)', 'rgba(27,17,12,0.72)']} locations={[0, 0.3, 0.6, 1]} style={StyleSheet.absoluteFill} />
      </Animated.View>
      <Animated.View pointerEvents="box-none" style={[StyleSheet.absoluteFill, overlayStyle]}>
        {children}
      </Animated.View>
    </View>
  );
}

import * as Haptics from 'expo-haptics';
import { useFocusEffect } from 'expo-router';
import React, { useCallback } from 'react';
import { Platform, Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  FadeInUp,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

/* ---------- springs ---------- */
export const SPRING = { damping: 18, stiffness: 220, mass: 0.9, reduceMotion: ReduceMotion.System } as const;
export const SPRING_SOFT = { damping: 20, stiffness: 140, mass: 1, reduceMotion: ReduceMotion.System } as const;
export const SPRING_SNAPPY = { damping: 15, stiffness: 320, mass: 0.7, reduceMotion: ReduceMotion.System } as const;

/* ---------- haptics (no-ops on web) ---------- */
export const haptic = {
  tap() {
    if (Platform.OS === 'web') return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  },
  select() {
    if (Platform.OS === 'web') return;
    Haptics.selectionAsync().catch(() => {});
  },
  bump() {
    if (Platform.OS === 'web') return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  },
};

const APressable = Animated.createAnimatedComponent(Pressable);

/** Pressable that springs down to `scale` while pressed and gives a light haptic tick. */
export function PressScale({
  scale = 0.96,
  haptics = true,
  style,
  onPressIn,
  onPressOut,
  onPress,
  children,
  ...rest
}: Omit<PressableProps, 'style'> & { scale?: number; haptics?: boolean; style?: StyleProp<ViewStyle>; children?: React.ReactNode }) {
  const reduced = useReducedMotion();
  const s = useSharedValue(1);
  // UI-thread only: the scale lives in a shared value and is read in a worklet style (no re-renders).
  const a = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return (
    <APressable
      {...rest}
      onPressIn={(e) => {
        // Reduce Motion: no press spring (the haptic tick and the action still happen).
        if (!reduced) s.set(withSpring(scale, SPRING_SNAPPY));
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        if (!reduced) s.set(withSpring(1, SPRING));
        onPressOut?.(e);
      }}
      onPress={(e) => {
        if (haptics) haptic.tap();
        onPress?.(e);
      }}
      style={[style, a]}
    >
      {children}
    </APressable>
  );
}

/** Staggered fade-up entrance for list items. */
export function FadeUp({ index = 0, style, children, step = 55 }: { index?: number; style?: StyleProp<ViewStyle>; children: React.ReactNode; step?: number }) {
  const reduced = useReducedMotion();
  return (
    <Animated.View
      entering={reduced ? undefined : FadeInUp.delay(Math.min(index, 10) * step).springify().damping(18).stiffness(160)}
      style={style}
    >
      {children}
    </Animated.View>
  );
}

/**
 * Spring entrance every time a screen gains focus: a gentle scale-up + fade, which gives the
 * "card opens into the screen" feel when combined with the press-scale on the card that was tapped.
 */
export function ScreenEnter({ children, style, from = 0.94 }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; from?: number }) {
  const reduced = useReducedMotion();
  const p = useSharedValue(reduced ? 1 : 0);
  useFocusEffect(
    useCallback(() => {
      if (reduced) {
        p.set(1);
        return;
      }
      p.set(0);
      p.set(withSpring(1, SPRING_SOFT));
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [reduced]),
  );
  const a = useAnimatedStyle(() => ({
    opacity: Math.min(1, p.value * 1.8),
    transform: [{ scale: from + (1 - from) * p.value }, { translateY: (1 - p.value) * 18 }],
  }));
  return <Animated.View style={[{ flex: 1 }, style, a]}>{children}</Animated.View>;
}

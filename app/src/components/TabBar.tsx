import { Ionicons } from '@expo/vector-icons';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, shadowStrong } from '../theme';
import { Glass, haptic, Txt, type IconName } from './ui';

const META: Record<string, { label: string; icon: IconName; on: IconName }> = {
  index: { label: 'Discover', icon: 'compass-outline', on: 'compass' },
  drop: { label: 'Drop', icon: 'flash-outline', on: 'flash' },
  wallet: { label: 'Wallet', icon: 'wallet-outline', on: 'wallet' },
  me: { label: 'Me', icon: 'person-outline', on: 'person' },
};

/** Floating glass pill tab bar with a springy savanna-gold indicator. */
export function TabBar({ state, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const [w, setW] = useState(0);
  const n = state.routes.length;
  const seg = (w - 12) / n;
  const x = useSharedValue(0);
  useEffect(() => {
    x.value = withSpring(state.index * seg, { damping: 17, stiffness: 190 });
  }, [state.index, seg, x]);
  const ind = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: Math.max(insets.bottom, 10) + 4, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10, paddingHorizontal: '4%' }}>
      <View style={[{ borderRadius: 999, flex: 1, maxWidth: 400 }, shadowStrong]} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
        <Glass radius={999} style={{ height: 70, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6 }}>
          {w > 0 ? <Animated.View style={[{ position: 'absolute', left: 6, top: 7, bottom: 7, width: seg, borderRadius: 999, backgroundColor: colors.accent }, ind]} /> : null}
          {state.routes.map((r, i) => {
            const m = META[r.name] ?? { label: r.name, icon: 'ellipse-outline', on: 'ellipse' };
            const focused = state.index === i;
            return (
              <Pressable
                key={r.key}
                testID={`tab-${r.name}`}
                accessibilityRole="tab"
                accessibilityState={{ selected: focused }}
                accessibilityLabel={m.label}
                onPress={() => {
                  if (!focused) {
                    haptic.select();
                    navigateToTab(r.key);
                  }
                }}
                style={{ flex: 1, height: 56, alignItems: 'center', justifyContent: 'center', gap: 2 }}
              >
                <Ionicons name={focused ? m.on : m.icon} size={22} color={colors.ink} />
                <Txt size={11} w={focused ? 'semibold' : 'medium'} color={focused ? colors.ink : colors.ink2}>
                  {m.label}
                </Txt>
              </Pressable>
            );
          })}
        </Glass>
      </View>
    </View>
  );
}

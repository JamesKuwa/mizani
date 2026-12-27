import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type PressableProps,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  FadeInDown,
  FadeOutUp,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { initials } from '../lib/format';
import { Glass } from './Glass';
import { colors, fonts, radii, shadow } from '../theme';

export type IconName = React.ComponentProps<typeof Ionicons>['name'];

// ---------- haptics (no-ops where unsupported) ----------
export const haptic = {
  light: () => Platform.OS !== 'web' && Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}),
  medium: () => Platform.OS !== 'web' && Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}),
  success: () => Platform.OS !== 'web' && Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}),
  error: () => Platform.OS !== 'web' && Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {}),
  select: () => Platform.OS !== 'web' && Haptics.selectionAsync().catch(() => {}),
};

// ---------- text ----------
type TxtProps = TextProps & { w?: 'regular' | 'medium' | 'semibold' | 'bold'; size?: number; color?: string; style?: StyleProp<TextStyle> };
export function Txt({ w = 'regular', size = 15, color = colors.ink, style, ...rest }: TxtProps) {
  return <Text {...rest} style={[{ fontFamily: fonts[w], fontSize: size, color, letterSpacing: -0.1 }, style]} />;
}
export function Display({ size = 30, color = colors.ink, style, ...rest }: TxtProps) {
  return <Text {...rest} style={[{ fontFamily: fonts.display, fontSize: size, color, letterSpacing: -0.4, lineHeight: size * 1.12 }, style]} />;
}

export { Glass };

// ---------- press feedback ----------
const APress = Animated.createAnimatedComponent(Pressable);
export function Bouncy({ style, children, onPressIn, onPressOut, scaleTo = 0.96, ...rest }: PressableProps & { style?: StyleProp<ViewStyle>; scaleTo?: number; children?: React.ReactNode }) {
  const s = useSharedValue(1);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return (
    <APress
      {...rest}
      onPressIn={(e) => {
        s.value = withSpring(scaleTo, { damping: 15, stiffness: 400 });
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        s.value = withSpring(1, { damping: 12, stiffness: 300 });
        onPressOut?.(e);
      }}
      style={[style, a]}
    >
      {children}
    </APress>
  );
}

type BtnProps = {
  title: string;
  onPress?: () => void;
  variant?: 'dark' | 'primary' | 'accent' | 'light' | 'outline' | 'ghost';
  icon?: IconName;
  iconRight?: IconName;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  small?: boolean;
  testID?: string;
};
export function PillButton({ title, onPress, variant = 'dark', icon, iconRight, loading, disabled, style, small, testID }: BtnProps) {
  const bg = { dark: colors.ink, primary: colors.primary, accent: colors.accent, light: colors.card, outline: 'transparent', ghost: 'transparent' }[variant];
  const fg = variant === 'dark' || variant === 'primary' ? '#fff' : colors.ink;
  return (
    <Bouncy
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={title}
      disabled={disabled || loading}
      onPress={() => {
        haptic.light();
        onPress?.();
      }}
      style={[
        {
          height: small ? 40 : 54,
          paddingHorizontal: small ? 16 : 24,
          borderRadius: radii.pill,
          backgroundColor: bg,
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'row',
          gap: 8,
          opacity: disabled ? 0.45 : 1,
          borderWidth: variant === 'outline' ? 1.5 : 0,
          borderColor: colors.ink,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={small ? 16 : 18} color={fg} /> : null}
          <Txt w="semibold" size={small ? 14 : 16} color={fg}>
            {title}
          </Txt>
          {iconRight ? <Ionicons name={iconRight} size={small ? 16 : 18} color={fg} /> : null}
        </>
      )}
    </Bouncy>
  );
}

export function IconButton({ name, onPress, size = 44, glass, bg = colors.card, color = colors.ink, style, label }: { name: IconName; onPress?: () => void; size?: number; glass?: boolean; bg?: string; color?: string; style?: StyleProp<ViewStyle>; label?: string }) {
  const inner = <Ionicons name={name} size={size * 0.45} color={color} />;
  return (
    <Bouncy
      accessibilityRole="button"
      accessibilityLabel={label ?? name}
      onPress={() => {
        haptic.light();
        onPress?.();
      }}
      style={[{ width: size, height: size }, style]}
      hitSlop={6}
    >
      {glass ? (
        <Glass radius={size / 2} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          {inner}
        </Glass>
      ) : (
        <View style={[{ flex: 1, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }, bg === colors.card ? shadow : null]}>{inner}</View>
      )}
    </Bouncy>
  );
}

// ---------- avatar ----------
const AV = [colors.accent, colors.blush, colors.sky, '#FFD7B5', '#BFE8D2', '#F7C8D8'];
export function Avatar({ uri, name, size = 44, ring }: { uri?: string | null; name?: string | null; size?: number; ring?: boolean }) {
  const real = uri && /^(https?:|file:|data:|content:|blob:)/.test(uri);
  const seed = (name ?? '?').split('').reduce((a, c) => a + c.charCodeAt(0), 0);
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: AV[seed % AV.length], alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderWidth: ring ? 3 : 0, borderColor: '#fff' }}>
      {real ? <Image source={{ uri: uri! }} style={{ width: '100%', height: '100%' }} contentFit="cover" transition={200} /> : <Txt w="bold" size={size * 0.36}>{initials(name)}</Txt>}
    </View>
  );
}

// ---------- chips & segmented ----------
export function Chip({ label, active, onPress, icon, style }: { label: string; active?: boolean; onPress?: () => void; icon?: IconName; style?: StyleProp<ViewStyle> }) {
  return (
    <Bouncy
      onPress={() => {
        haptic.select();
        onPress?.();
      }}
      style={[
        { height: 40, paddingHorizontal: 16, borderRadius: radii.pill, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: active ? colors.ink : colors.card, borderWidth: 1, borderColor: active ? colors.ink : colors.line },
        style,
      ]}
    >
      {icon ? <Ionicons name={icon} size={16} color={active ? colors.accent : colors.ink} /> : null}
      <Txt w="medium" size={14} color={active ? '#fff' : colors.ink}>
        {label}
      </Txt>
    </Bouncy>
  );
}

/** Pill tabs with a springy sliding indicator. */
export function Segmented<T extends string>({ options, value, onChange, style, dark }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void; style?: StyleProp<ViewStyle>; dark?: boolean }) {
  const [w, setW] = useState(0);
  const idx = Math.max(0, options.findIndex((o) => o.value === value));
  const x = useSharedValue(0);
  const seg = w / options.length;
  useEffect(() => {
    x.value = withSpring(idx * seg, { damping: 18, stiffness: 220 });
  }, [idx, seg, x]);
  const ind = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <View onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width - 8)} style={[{ flexDirection: 'row', backgroundColor: dark ? colors.dark2 : '#ECE9E0', borderRadius: radii.pill, padding: 4, height: 48 }, style]}>
      {w > 0 ? <Animated.View style={[{ position: 'absolute', top: 4, left: 4, bottom: 4, width: seg, borderRadius: radii.pill, backgroundColor: dark ? colors.accent : colors.card }, !dark && shadow, ind]} /> : null}
      {options.map((o) => (
        <Pressable
          key={o.value}
          accessibilityRole="tab"
          accessibilityState={{ selected: o.value === value }}
          onPress={() => {
            haptic.select();
            onChange(o.value);
          }}
          style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
        >
          <Txt w={o.value === value ? 'semibold' : 'medium'} size={14} color={dark ? (o.value === value ? colors.ink : '#bbb') : o.value === value ? colors.ink : colors.muted}>
            {o.label}
          </Txt>
        </Pressable>
      ))}
    </View>
  );
}

export function Stepper({ value, onChange, min = 0, max = 16 }: { value: number; onChange: (n: number) => void; min?: number; max?: number }) {
  const btn = (name: IconName, disabled: boolean, d: number) => (
    <Bouncy
      disabled={disabled}
      onPress={() => {
        haptic.select();
        onChange(value + d);
      }}
      style={{ width: 36, height: 36, borderRadius: 18, borderWidth: 1.5, borderColor: disabled ? colors.line : colors.ink2, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.4 : 1 }}
    >
      <Ionicons name={name} size={18} color={colors.ink} />
    </Bouncy>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
      {btn('remove', value <= min, -1)}
      <Animated.View key={value} entering={FadeInDown.duration(160)}>
        <Txt w="semibold" size={16} style={{ minWidth: 20, textAlign: 'center' }}>
          {value}
        </Txt>
      </Animated.View>
      {btn('add', value >= max, 1)}
    </View>
  );
}

// ---------- heart ----------
export function HeartButton({ active, onToggle, size = 36, light }: { active: boolean; onToggle: () => void; size?: number; light?: boolean }) {
  const s = useSharedValue(1);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={active ? 'Remove from wishlist' : 'Save to wishlist'}
      hitSlop={10}
      onPress={() => {
        s.value = withSequence(withTiming(0.7, { duration: 90 }), withSpring(1.25, { damping: 4, stiffness: 300 }), withSpring(1, { damping: 10 }));
        if (active) haptic.light();
        else haptic.success();
        onToggle();
      }}
    >
      <Animated.View style={[{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: light ? 'rgba(255,255,255,0.92)' : 'rgba(17,17,17,0.35)' }, a]}>
        <Ionicons name={active ? 'heart' : 'heart-outline'} size={size * 0.55} color={active ? colors.coral : light ? colors.ink : '#fff'} />
      </Animated.View>
    </Pressable>
  );
}

// ---------- skeleton shimmer ----------
export function Skeleton({ style }: { style?: StyleProp<ViewStyle> }) {
  const t = useSharedValue(0);
  const [w, setW] = useState(300);
  useEffect(() => {
    t.value = withRepeat(withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.ease) }), -1, false);
  }, [t]);
  const a = useAnimatedStyle(() => ({ transform: [{ translateX: interpolate(t.value, [0, 1], [-w, w]) }] }));
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={[{ backgroundColor: '#E9E6DC', overflow: 'hidden', borderRadius: radii.md }, style]}>
      <Animated.View style={[StyleSheet.absoluteFill, a]}>
        <LinearGradient colors={['transparent', 'rgba(255,255,255,0.65)', 'transparent']} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={{ flex: 1 }} />
      </Animated.View>
    </View>
  );
}

export function Stars({ value, size = 14, onChange }: { value: number; size?: number; onChange?: (n: number) => void }) {
  return (
    <View style={{ flexDirection: 'row', gap: 2 }}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Pressable
          key={i}
          disabled={!onChange}
          hitSlop={4}
          onPress={() => {
            haptic.select();
            onChange?.(i === value ? 0 : i);
          }}
        >
          <Ionicons name={value >= i ? 'star' : value >= i - 0.5 ? 'star-half' : 'star-outline'} size={size} color={value >= i - 0.5 ? colors.ink : colors.muted} />
        </Pressable>
      ))}
    </View>
  );
}

export function StatTile({ label, value, tone = 'light', icon, style }: { label: string; value: string; tone?: 'light' | 'accent' | 'dark' | 'blush'; icon?: IconName; style?: StyleProp<ViewStyle> }) {
  const bg = { light: colors.card, accent: colors.accent, dark: colors.dark, blush: colors.blushSoft }[tone];
  const fg = tone === 'dark' ? '#fff' : colors.ink;
  return (
    <View style={[{ flex: 1, backgroundColor: bg, borderRadius: radii.lg, padding: 16, minHeight: 104, justifyContent: 'space-between' }, style]}>
      {icon ? <Ionicons name={icon} size={20} color={tone === 'dark' ? colors.accent : colors.ink} /> : null}
      <View>
        <Display size={28} color={fg}>
          {value}
        </Display>
        <Txt size={12} color={tone === 'dark' ? '#aaa' : colors.ink2}>
          {label}
        </Txt>
      </View>
    </View>
  );
}

export function SectionTitle({ title, action, onAction, style }: { title: string; action?: string; onAction?: () => void; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', paddingHorizontal: 20, marginBottom: 12 }, style]}>
      <Display size={24}>{title}</Display>
      {action ? (
        <Pressable onPress={onAction} hitSlop={8}>
          <Txt w="medium" size={14} color={colors.ink2} style={{ textDecorationLine: 'underline' }}>
            {action}
          </Txt>
        </Pressable>
      ) : null}
    </View>
  );
}

export function Empty({ icon, title, body, action, onAction }: { icon: IconName; title: string; body: string; action?: string; onAction?: () => void }) {
  return (
    <Animated.View entering={FadeInDown.springify()} style={{ alignItems: 'center', padding: 32, gap: 10 }}>
      <View style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', marginBottom: 6 }}>
        <Ionicons name={icon} size={36} color={colors.ink} />
      </View>
      <Display size={24} style={{ textAlign: 'center' }}>
        {title}
      </Display>
      <Txt color={colors.ink2} style={{ textAlign: 'center', lineHeight: 21 }}>
        {body}
      </Txt>
      {action ? <PillButton title={action} onPress={onAction} style={{ marginTop: 10 }} iconRight="arrow-forward" /> : null}
    </Animated.View>
  );
}

export function ToastView({ text, tone }: { text: string; tone?: 'ok' | 'error' }) {
  return (
    <Animated.View entering={FadeInDown.springify().damping(14)} exiting={FadeOutUp.duration(200)} pointerEvents="none" style={{ alignSelf: 'center' }}>
      <View style={{ backgroundColor: tone === 'error' ? colors.danger : colors.ink, paddingHorizontal: 18, paddingVertical: 12, borderRadius: radii.pill, flexDirection: 'row', gap: 8, alignItems: 'center', ...shadow }}>
        <Ionicons name={tone === 'error' ? 'alert-circle' : 'checkmark-circle'} size={18} color={tone === 'error' ? '#fff' : colors.accent} />
        <Txt w="medium" color="#fff" size={14}>
          {text}
        </Txt>
      </View>
    </Animated.View>
  );
}

export function Card({ children, style, tone = 'light' }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; tone?: 'light' | 'accent' | 'dark' | 'blush' }) {
  const bg = { light: colors.card, accent: colors.accent, dark: colors.dark, blush: colors.blushSoft }[tone];
  return <View style={[{ backgroundColor: bg, borderRadius: radii.lg, padding: 18, borderCurve: 'continuous' }, style]}>{children}</View>;
}

export function Divider({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[{ height: StyleSheet.hairlineWidth, backgroundColor: colors.line, marginVertical: 20 }, style]} />;
}

export function Row({ children, style, gap = 8 }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; gap?: number }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>;
}

/**
 * Brand lockup: the chosen mark (sun over hills, cream + gold, assets/mark-trim.png) and the
 * "Mizani" wordmark in Fraunces. On light backgrounds the mark sits on a terracotta tile.
 */
export function Logo({ size = 30, color = colors.ink, onPrimary = false, wordmark = true }: { size?: number; color?: string; onPrimary?: boolean; wordmark?: boolean }) {
  const markW = size * 1.5;
  const markH = markW * (418 / 752);
  const img = <Image source={require('../../assets/mark-trim.png')} style={{ width: markW, height: markH }} contentFit="contain" accessibilityIgnoresInvertColors />;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: size * 0.32 }} accessible accessibilityRole="image" accessibilityLabel="Mizani">
      {onPrimary ? (
        img
      ) : (
        <View style={{ backgroundColor: colors.primary, borderRadius: size * 0.36, paddingHorizontal: size * 0.2, paddingVertical: size * 0.22 }}>{img}</View>
      )}
      {wordmark ? <Text style={{ fontFamily: fonts.display, fontSize: size, color: onPrimary ? colors.cream : color, letterSpacing: -size * 0.02, lineHeight: size * 1.15 }}>Mizani</Text> : null}
    </View>
  );
}

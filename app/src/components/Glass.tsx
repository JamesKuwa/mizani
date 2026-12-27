import { BlurTargetView, BlurView } from 'expo-blur';
import { useFocusEffect } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import React, { createContext, useCallback, useContext, useRef, useSyncExternalStore, type RefObject } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';

/* ------------------------------------------------------------------------------------------------
 * <Glass> — one reusable "Liquid Glass" surface.
 *
 *  iOS 26+      → the native UIGlassEffect via expo-glass-effect (real refraction + specular).
 *  iOS < 26     → UIVisualEffectView blur (expo-blur) + the imitation layers below.
 *  Android      → expo-blur's Dimezis blur when a blur target is available (Android 12+), otherwise a
 *                 dense frosted tint. Both get the imitation layers: tint, specular sheen, refractive
 *                 rim, inner glow and a bright hairline edge, so it reads as glass even without blur.
 *  Web          → CSS backdrop-filter (expo-blur web) + the same layers.
 * ---------------------------------------------------------------------------------------------- */

export type GlassTone = 'light' | 'dark' | 'clear';

let nativeGlass: null | { GlassView: React.ComponentType<any> } = null;
if (Platform.OS === 'ios') {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('expo-glass-effect');
    if (mod?.isLiquidGlassAvailable?.()) nativeGlass = { GlassView: mod.GlassView };
  } catch {
    nativeGlass = null;
  }
}
/** True when the native iOS 26 Liquid Glass view is in use. */
export const usingNativeGlass = !!nativeGlass;

/* ---------- Android blur targets ----------
 * Android's blur needs an explicit target view (a BlurTargetView) that is NOT an ancestor of the
 * blur. Screens wrap their scrolling content in <GlassScreen>; floating overlays rendered in its
 * `overlay` slot, and the tab bar (via the active-screen registry), blur that content. */
type TargetRef = RefObject<React.ComponentRef<typeof View> | null>;
const TargetCtx = createContext<TargetRef | null>(null);

let activeTarget: TargetRef | null = null;
const subs = new Set<() => void>();
function setActiveTarget(t: TargetRef | null) {
  activeTarget = t;
  subs.forEach((f) => f());
}
/** The blur target of the focused screen (used by the floating tab bar). */
export function useActiveGlassTarget() {
  return useSyncExternalStore(
    (cb) => {
      subs.add(cb);
      return () => subs.delete(cb);
    },
    () => activeTarget,
    () => null,
  );
}

const androidBlur = Platform.OS === 'android' && typeof Platform.Version === 'number' && Platform.Version >= 31;

/** Screen wrapper: content becomes a blur target; `overlay` (floating glass) is drawn above it. */
export function GlassScreen({ children, overlay, style }: { children: React.ReactNode; overlay?: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const ref = useRef<React.ComponentRef<typeof View>>(null);
  useFocusEffect(
    useCallback(() => {
      setActiveTarget(ref);
      return () => {
        if (activeTarget === ref) setActiveTarget(null);
      };
    }, []),
  );
  return (
    <View style={[{ flex: 1 }, style]}>
      <BlurTargetView ref={ref} style={{ flex: 1 }} collapsable={false}>
        {children}
      </BlurTargetView>
      <TargetCtx.Provider value={ref}>{overlay}</TargetCtx.Provider>
    </View>
  );
}

export interface GlassProps extends ViewProps {
  radius?: number;
  tone?: GlassTone;
  /** Blur strength 1–100. */
  intensity?: number;
  /** Explicit blur target (Android). Defaults to the nearest <GlassScreen> overlay target. */
  target?: TargetRef | null;
  /** Soft drop shadow under the glass. */
  elevated?: boolean;
  /** Native iOS glass reacts to touch. */
  interactive?: boolean;
  /** Extra tint colour layered on top (e.g. a brand hue at low alpha). */
  tint?: string;
  children?: React.ReactNode;
}

/* Tints. Light glass is kept bright and slightly warm (a grey/blue cast reads as "muddy" over
 * photos); dark glass is a clean ink rather than a brown-grey; clear is a neutral smoke for white
 * text over photos. `blurred` sits on a live blur, `solid` is the frosted fallback with no blur. */
const TINT = {
  light: { blurred: 'rgba(255,253,251,0.58)', solid: 'rgba(255,253,251,0.86)' },
  clear: { blurred: 'rgba(18,14,13,0.22)', solid: 'rgba(18,14,13,0.36)' },
  dark: { blurred: 'rgba(24,20,19,0.86)', solid: 'rgba(26,22,21,0.95)' },
} as const;

/** Web only: a brighter, more saturated backdrop than expo-blur's default (which greys photos out). */
const WEB_BACKDROP = {
  light: 'blur(18px) saturate(185%) brightness(1.08)',
  clear: 'blur(14px) saturate(160%)',
  dark: 'blur(16px) saturate(140%)',
} as const;

export function Glass({
  radius = 24,
  tone = 'light',
  intensity,
  target,
  elevated = true,
  interactive,
  tint,
  style,
  children,
  ...rest
}: GlassProps) {
  const ctxTarget = useContext(TargetCtx);
  const t = target === undefined ? ctxTarget : target;
  const dark = tone === 'dark' || tone === 'clear';
  const shadow: ViewStyle | null = elevated
    ? { boxShadow: dark ? '0px 10px 26px rgba(25,15,12,0.30)' : '0px 8px 24px rgba(110,70,60,0.14)' }
    : null;

  if (nativeGlass) {
    const { GlassView } = nativeGlass;
    return (
      <GlassView
        {...rest}
        glassEffectStyle={tone === 'clear' ? 'clear' : 'regular'}
        tintColor={tint ?? (tone === 'dark' ? 'rgba(30,24,22,0.6)' : tone === 'clear' ? 'rgba(30,24,22,0.15)' : undefined)}
        isInteractive={interactive}
        colorScheme={dark ? 'dark' : 'light'}
        style={[{ borderRadius: radius, overflow: 'hidden' }, shadow, style]}
      >
        {children}
      </GlassView>
    );
  }

  const blurAvailable = Platform.OS === 'web' || Platform.OS === 'ios' || (androidBlur && !!t);
  const fill = blurAvailable ? TINT[tone].blurred : TINT[tone].solid;
  const blurIntensity = intensity ?? (dark ? 40 : 55);

  return (
    <View {...rest} style={[{ borderRadius: radius }, shadow, style]}>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }]}>
        {Platform.OS === 'web' ? (
          // CSS backdrop-filter directly: expo-blur's web tint adds a grey layer on top of ours.
          <View style={[StyleSheet.absoluteFill, { borderRadius: radius, backdropFilter: WEB_BACKDROP[tone], WebkitBackdropFilter: WEB_BACKDROP[tone] } as ViewStyle]} />
        ) : blurAvailable ? (
          <BlurView
            intensity={blurIntensity}
            tint={dark ? 'dark' : 'extraLight'}
            blurMethod={Platform.OS === 'android' ? 'dimezisBlurViewSdk31Plus' : undefined}
            blurTarget={Platform.OS === 'android' ? (t ?? undefined) : undefined}
            style={[StyleSheet.absoluteFill, { borderRadius: radius }]}
          />
        ) : null}
        <View style={[StyleSheet.absoluteFill, { backgroundColor: fill }]} />
        {tint ? <View style={[StyleSheet.absoluteFill, { backgroundColor: tint }]} /> : null}
        {/* specular sheen (top) + refracted light pooling at the bottom rim */}
        <LinearGradient
          colors={
            dark
              ? ['rgba(255,255,255,0.13)', 'rgba(255,255,255,0.02)', 'rgba(255,255,255,0)', 'rgba(255,255,255,0.05)']
              : ['rgba(255,255,255,0.78)', 'rgba(255,255,255,0.30)', 'rgba(255,250,247,0.12)', 'rgba(255,255,255,0.36)']
          }
          locations={[0, 0.42, 0.72, 1]}
          style={StyleSheet.absoluteFill}
        />
        {/* diagonal glint */}
        <LinearGradient
          colors={dark ? ['rgba(255,255,255,0.08)', 'rgba(255,255,255,0)'] : ['rgba(255,255,255,0.50)', 'rgba(255,255,255,0)']}
          start={{ x: 0, y: 0 }}
          end={{ x: 0.55, y: 0.6 }}
          style={StyleSheet.absoluteFill}
        />
        {/* inner glow + bright hairline edge (brighter on top, like light hitting the rim) */}
        <View
          style={[
            StyleSheet.absoluteFill,
            {
              borderRadius: radius,
              borderWidth: 1.2,
              borderColor: dark ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.78)',
              borderTopColor: dark ? 'rgba(255,255,255,0.34)' : 'rgba(255,255,255,1)',
              boxShadow: dark
                ? 'inset 0px 1px 1px rgba(255,255,255,0.22), inset 0px 0px 10px rgba(255,255,255,0.06)'
                : 'inset 0px 1px 1px rgba(255,255,255,0.95), inset 0px -1px 2px rgba(255,255,255,0.45), inset 0px 0px 14px rgba(255,255,255,0.38)',
            },
          ]}
        />
      </View>
      {children}
    </View>
  );
}

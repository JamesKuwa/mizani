import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { regionGradients } from '../theme';

/**
 * A venue's cover: its real thumbnail when one is uploaded, otherwise a region-tinted gradient
 * with a quiet sun-and-hills mark. Never a stock photo standing in for a place.
 */
export function Cover({ uri, region, style, mark = true }: { uri?: string | null; region?: string | null; style?: StyleProp<ViewStyle>; mark?: boolean }) {
  const g = regionGradients[region ?? 'default'] ?? regionGradients.default!;
  return (
    <View style={[{ overflow: 'hidden', backgroundColor: g[0] }, style]}>
      {uri ? (
        <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={250} cachePolicy="disk" />
      ) : (
        <>
          <LinearGradient colors={g} start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }} style={StyleSheet.absoluteFill} />
          {mark ? (
            <Svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMax slice" style={StyleSheet.absoluteFill}>
              <Circle cx={70} cy={38} r={11} fill="rgba(255,240,210,0.55)" />
              <Path d="M0 78 L22 60 L38 70 L58 50 L78 66 L100 56 L100 100 L0 100 Z" fill="rgba(34,21,15,0.16)" />
              <Path d="M0 88 L18 78 L40 86 L64 72 L86 82 L100 78 L100 100 L0 100 Z" fill="rgba(34,21,15,0.22)" />
            </Svg>
          ) : null}
        </>
      )}
    </View>
  );
}

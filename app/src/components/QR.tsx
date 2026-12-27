import QRCode from 'qrcode';
import React, { memo, useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

/** QR drawn as one SVG path from the stored voucher token: no network, no native module. */
export const QR = memo(function QR({ value, size, color = '#000', bg = '#fff' }: { value: string; size: number; color?: string; bg?: string }) {
  const { d, n } = useMemo(() => {
    const qr = QRCode.create(value, { errorCorrectionLevel: 'M' });
    const count = qr.modules.size;
    const data = qr.modules.data;
    let path = '';
    for (let y = 0; y < count; y++) {
      let x = 0;
      while (x < count) {
        if (data[y * count + x]) {
          let run = 1;
          while (x + run < count && data[y * count + x + run]) run++;
          path += `M${x + 4} ${y + 4}h${run}v1h-${run}z`;
          x += run;
        } else x++;
      }
    }
    return { d: path, n: count + 8 }; // 4-module quiet zone
  }, [value]);
  return (
    <View accessible accessibilityLabel="Entry QR code" style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox={`0 0 ${n} ${n}`}>
        <Rect x={0} y={0} width={n} height={n} fill={bg} />
        <Path d={d} fill={color} />
      </Svg>
    </View>
  );
});

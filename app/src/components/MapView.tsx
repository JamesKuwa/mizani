import React, { useEffect, useMemo, useRef } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { WebView as RNWebView } from 'react-native-webview';
import { MAPBOX_TOKEN } from '../config';
import { mapHtml, type MapPayload } from './mapHtml';

// react-native-webview's class typings don't line up with React 19.3 types yet.
const WebView = RNWebView as unknown as React.ComponentType<Record<string, unknown> & { ref?: unknown }>;
type WebViewHandle = { injectJavaScript: (js: string) => void };

export type MapViewProps = MapPayload & { style?: StyleProp<ViewStyle>; onSelect?: (id: string) => void; onTapMap?: () => void };

/** MapLibre map inside a WebView (Mapbox raster tiles when a token is set, else OpenFreeMap). */
export function MizaniMap({ points, selectedId, fit, line, style, onSelect, onTapMap }: MapViewProps) {
  const ref = useRef<WebViewHandle>(null);
  const ready = useRef(false);
  const html = useMemo(() => mapHtml(MAPBOX_TOKEN), []);
  const payload = JSON.stringify({ points, selectedId, fit, line });
  const push = () => ref.current?.injectJavaScript(`window.mz && window.mz.update(${payload}); true;`);
  useEffect(() => {
    if (ready.current) push();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payload]);
  return (
    <View style={[{ overflow: 'hidden', backgroundColor: '#E8E4D8' }, style]}>
      <WebView
        ref={ref}
        originWhitelist={['*']}
        source={{ html, baseUrl: 'https://mizani.local/' }}
        style={{ flex: 1, backgroundColor: 'transparent' }}
        javaScriptEnabled
        domStorageEnabled
        setSupportMultipleWindows={false}
        overScrollMode="never"
        bounces={false}
        nestedScrollEnabled
        onMessage={(e: { nativeEvent: { data: string } }) => {
          try {
            const m = JSON.parse(e.nativeEvent.data);
            if (m.type === 'ready') {
              ready.current = true;
              push();
            } else if (m.type === 'marker') onSelect?.(m.id);
            else if (m.type === 'tap') onTapMap?.();
          } catch {
            /* ignore */
          }
        }}
      />
    </View>
  );
}

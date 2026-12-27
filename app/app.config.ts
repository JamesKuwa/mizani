import type { ExpoConfig } from 'expo/config';
import { ANDROID_PACKAGE, APP_NAME, APP_SCHEME, IOS_BUNDLE_ID } from './src/config.ts';

const config: ExpoConfig = {
  name: APP_NAME,
  slug: 'mizani',
  scheme: APP_SCHEME, // ke.mizani.app://login-callback
  version: '0.7.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'light',
  backgroundColor: '#F6EFE3',
  ios: {
    supportsTablet: false,
    bundleIdentifier: IOS_BUNDLE_ID,
  },
  android: {
    package: ANDROID_PACKAGE,
    versionCode: 7,
    adaptiveIcon: {
      backgroundColor: '#B8441F',
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundImage: './assets/android-icon-background.png',
      monochromeImage: './assets/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
    softwareKeyboardLayoutMode: 'resize',
    // No location, camera or contacts: Mizani asks for nothing it doesn't use (see docs/PLAY_STORE.md).
    blockedPermissions: ['android.permission.RECORD_AUDIO', 'android.permission.SYSTEM_ALERT_WINDOW'],
  },
  web: { favicon: './assets/favicon.png', bundler: 'metro', output: 'single' },
  plugins: [
    'expo-router',
    'expo-secure-store',
    'expo-image',
    'expo-web-browser',
    'expo-font',
    ['expo-splash-screen', { backgroundColor: '#B8441F', image: './assets/splash-icon.png', imageWidth: 200 }],
  ],
  experiments: { typedRoutes: false },
};

export default config;

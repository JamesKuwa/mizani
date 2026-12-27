/** Single source of truth for the app's identity and build-time settings. */
export const APP_NAME = 'Mizani';
export const APP_TAGLINE = 'Weekends worth the drive.';
export const APP_SCHEME = 'ke.mizani.app';
export const ANDROID_PACKAGE = 'ke.mizani.app';
export const IOS_BUNDLE_ID = 'ke.mizani.app';

/** Deep link the Google and magic-link flows return to: ke.mizani.app://login-callback */
export const AUTH_CALLBACK_PATH = 'login-callback';
export const AUTH_REDIRECT = `${APP_SCHEME}://${AUTH_CALLBACK_PATH}`;

export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://kbtrfoztvcaaaknpniyt.supabase.co';
export const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

/** Public base URL of the R2 bucket that holds reels and thumbnails (empty until set up). */
export const MEDIA_BASE_URL = process.env.EXPO_PUBLIC_MEDIA_BASE_URL ?? '';
/** Web app that hosts /split/<code>, /book/<slug>, /privacy. */
export const WEB_BASE_URL = process.env.EXPO_PUBLIC_WEB_BASE_URL || 'https://mizani.pages.dev';
export const PRIVACY_URL = 'https://mizani.pages.dev/privacy/';
/** Public Mapbox token (pk.*). Without it the map uses keyless OpenFreeMap tiles. */
export const MAPBOX_TOKEN = process.env.EXPO_PUBLIC_MAPBOX_TOKEN ?? '';

export function mediaUrl(key?: string | null): string | null {
  if (!key) return null;
  if (/^https?:\/\//.test(key)) return key;
  if (!MEDIA_BASE_URL) return null;
  return `${MEDIA_BASE_URL.replace(/\/$/, '')}/${key.replace(/^\//, '')}`;
}

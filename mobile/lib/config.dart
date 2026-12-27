/// Build-time config, passed with --dart-define (see .github/workflows/android.yml).
class Config {
  static const supabaseUrl = String.fromEnvironment(
    'SUPABASE_URL',
    defaultValue: 'https://kbtrfoztvcaaaknpniyt.supabase.co',
  );
  static const supabaseAnonKey = String.fromEnvironment('SUPABASE_ANON_KEY');

  /// Public base URL of the Cloudflare R2 bucket holding reels/thumbnails.
  static const mediaBaseUrl = String.fromEnvironment('MEDIA_BASE_URL');

  /// Web Page that hosts /split/<code> (step 4).
  static const webBaseUrl = String.fromEnvironment('WEB_BASE_URL', defaultValue: 'https://mizani.pages.dev');

  /// Public Mapbox token (pk.*), from the MAPBOX_TOKEN repo secret.
  static const mapboxToken = String.fromEnvironment('MAPBOX_TOKEN');
  static const mapStyle = 'mapbox/outdoors-v12';

  /// Deep link the OAuth / magic-link flow returns to.
  static const authRedirect = 'ke.mizani.app://login-callback';

  static String media(String? key) {
    if (key == null || key.isEmpty) return '';
    if (key.startsWith('http')) return key;
    return '$mediaBaseUrl/$key';
  }
}

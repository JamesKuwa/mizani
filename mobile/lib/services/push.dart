import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';

import 'api.dart';

/// Thursday Weekend Drop pushes. Subscribes to FCM topic "thursday-drop" (sent by the
/// drop-release Edge Function) and saves the device token on the profile.
/// Builds without google-services.json (no Firebase project yet) simply skip this.
class Push {
  static const topic = 'thursday-drop';
  static bool _ready = false;

  static Future<void> init() async {
    try {
      await Firebase.initializeApp();
    } catch (_) {
      return; // no Firebase config in this build
    }
    _ready = true;
    final fm = FirebaseMessaging.instance;
    try {
      await fm.requestPermission(); // Android 13+ shows the notification prompt
      await fm.subscribeToTopic(topic);
      await saveToken(await fm.getToken());
      fm.onTokenRefresh.listen(saveToken);
    } catch (_) {
      // offline or Play services missing: try again next launch
    }
  }

  /// Call after sign-in too, so the token is attached to the account.
  static Future<void> saveToken([String? token]) async {
    if (!_ready) return;
    final uid = sb.auth.currentUser?.id;
    if (uid == null) return;
    token ??= await FirebaseMessaging.instance.getToken();
    if (token == null) return;
    try {
      await sb.from('profiles').update({'fcm_token': token}).eq('id', uid);
    } catch (_) {}
  }
}

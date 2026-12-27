import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import 'config.dart';
import 'screens/home_shell.dart';
import 'services/push.dart';
import 'theme.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await Supabase.initialize(
    url: Config.supabaseUrl,
    anonKey: Config.supabaseAnonKey,
    authOptions: const FlutterAuthClientOptions(authFlowType: AuthFlowType.pkce),
  );
  runApp(const MizaniApp());
  Push.init(); // Weekend Drop notifications (skipped when the build has no Firebase config)
  Supabase.instance.client.auth.onAuthStateChange.listen((e) {
    if (e.event == AuthChangeEvent.signedIn) Push.saveToken();
  });
}

class MizaniApp extends StatelessWidget {
  const MizaniApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Mizani',
      debugShowCheckedModeBanner: false,
      theme: mizaniTheme(),
      home: const HomeShell(),
    );
  }
}

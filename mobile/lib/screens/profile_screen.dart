import 'dart:async';

import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../config.dart';

/// Sign in with Google (Supabase OAuth) or an email magic link. Phone is taken at checkout.
class ProfileScreen extends StatefulWidget {
  const ProfileScreen({super.key});
  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> {
  final email = TextEditingController();
  String? msg;
  late final StreamSubscription<AuthState> _sub;
  final auth = Supabase.instance.client.auth;

  @override
  void initState() {
    super.initState();
    _sub = auth.onAuthStateChange.listen((s) {
      if (!mounted) return;
      setState(() {});
      if (s.event == AuthChangeEvent.signedIn && Navigator.canPop(context)) Navigator.pop(context);
    });
  }

  @override
  void dispose() {
    _sub.cancel();
    super.dispose();
  }

  Future<void> _google() async {
    try {
      await auth.signInWithOAuth(OAuthProvider.google, redirectTo: Config.authRedirect);
    } catch (e) {
      setState(() => msg = 'Google sign-in isn\'t available yet.');
    }
  }

  Future<void> _magic() async {
    final e = email.text.trim();
    if (!e.contains('@')) return setState(() => msg = 'Enter your email.');
    try {
      await auth.signInWithOtp(email: e, emailRedirectTo: Config.authRedirect);
      setState(() => msg = 'Check your email for a sign-in link.');
    } catch (_) {
      setState(() => msg = 'Couldn\'t send the link. Try again.');
    }
  }

  @override
  Widget build(BuildContext context) {
    final user = auth.currentUser;
    return Scaffold(
      appBar: AppBar(title: Text(user == null ? 'Sign in' : 'Me')),
      body: ListView(padding: const EdgeInsets.all(24), children: [
        if (user != null) ...[
          Text(user.email ?? user.phone ?? 'Signed in', style: Theme.of(context).textTheme.titleMedium),
          const SizedBox(height: 24),
          OutlinedButton(onPressed: () => auth.signOut(), child: const Text('Sign out')),
        ] else ...[
          const Text('Sign in to book passes, split with friends and keep your offline wallet.'),
          const SizedBox(height: 24),
          FilledButton.icon(onPressed: _google, icon: const Icon(Icons.g_mobiledata, size: 28), label: const Text('Continue with Google')),
          const SizedBox(height: 24),
          const Row(children: [Expanded(child: Divider()), Padding(padding: EdgeInsets.symmetric(horizontal: 8), child: Text('or')), Expanded(child: Divider())]),
          const SizedBox(height: 16),
          TextField(controller: email, keyboardType: TextInputType.emailAddress, decoration: const InputDecoration(labelText: 'Email')),
          const SizedBox(height: 12),
          OutlinedButton(onPressed: _magic, child: const Text('Email me a sign-in link')),
        ],
        if (msg != null) Padding(padding: const EdgeInsets.only(top: 16), child: Text(msg!, textAlign: TextAlign.center)),
      ]),
    );
  }
}

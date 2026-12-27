import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

const mizaniGreen = Color(0xFF0F5C4A); // tea-leaf green
const mizaniSand = Color(0xFFF4EDE1);
const mizaniSun = Color(0xFFE8A33D);

ThemeData mizaniTheme() {
  final scheme = ColorScheme.fromSeed(seedColor: mizaniGreen, secondary: mizaniSun);
  return ThemeData(
    colorScheme: scheme,
    useMaterial3: true,
    scaffoldBackgroundColor: mizaniSand,
    appBarTheme: const AppBarTheme(backgroundColor: mizaniSand, elevation: 0, centerTitle: false),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(52), textStyle: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600)),
    ),
  );
}

final _kes = NumberFormat.decimalPattern('en_KE');

/// Cents → "KES 3,500"
String kes(num cents) => 'KES ${_kes.format((cents / 100).round())}';

/// Cents → "\$40"
String usd(num cents) => '\$${(cents / 100).toStringAsFixed(cents % 100 == 0 ? 0 : 2)}';

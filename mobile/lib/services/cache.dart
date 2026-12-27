import 'dart:convert';

import 'package:drift/drift.dart';
import 'package:drift_flutter/drift_flutter.dart';

/// Small offline cache on Drift (SQLite). Stores the last good JSON response
/// per key (feed filter, venue id, my bookings) so the app opens with
/// content when the network drops on the road. No codegen: one raw table.
class CacheDb extends GeneratedDatabase {
  CacheDb() : super(driftDatabase(name: 'mizani_cache'));

  @override
  Iterable<TableInfo<Table, dynamic>> get allTables => const [];

  @override
  int get schemaVersion => 1;

  @override
  MigrationStrategy get migration => MigrationStrategy(
        onCreate: (m) async {
          await customStatement(
            'CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT NOT NULL, saved_at INTEGER NOT NULL)',
          );
        },
      );
}

class Cache {
  static CacheDb? _db;
  static CacheDb get db => _db ??= CacheDb();

  static Future<void> put(String key, Object json) async {
    try {
      await db.customStatement(
        'INSERT OR REPLACE INTO kv (k, v, saved_at) VALUES (?, ?, ?)',
        [key, jsonEncode(json), DateTime.now().millisecondsSinceEpoch],
      );
    } catch (_) {
      // cache is best effort
    }
  }

  static Future<dynamic> get(String key) async {
    try {
      final row = await db
          .customSelect('SELECT v FROM kv WHERE k = ?', variables: [Variable.withString(key)])
          .getSingleOrNull();
      return row == null ? null : jsonDecode(row.read<String>('v'));
    } catch (_) {
      return null;
    }
  }

  /// Network first; on failure fall back to the last cached copy.
  static Future<T> netFirst<T>(String key, Future<dynamic> Function() fetch, T Function(dynamic) parse) async {
    try {
      final fresh = await fetch();
      await put(key, fresh);
      return parse(fresh);
    } catch (e) {
      final old = await get(key);
      if (old == null) rethrow;
      return parse(old);
    }
  }
}

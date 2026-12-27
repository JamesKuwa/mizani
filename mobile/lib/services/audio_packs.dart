import 'dart:convert';
import 'dart:io';

import 'package:archive/archive.dart';
import 'package:http/http.dart' as http;
import 'package:path_provider/path_provider.dart';

import 'api.dart';

/// One downloaded audio pack, stored under <docs>/audio/<addonId>/ with its manifest.
class AudioTrack {
  final String file, title;
  final int? durationS;
  AudioTrack(this.file, this.title, this.durationS);
}

class AudioPack {
  final String addonId, title, dir;
  final String? narrator;
  final List<AudioTrack> tracks;
  AudioPack({required this.addonId, required this.title, required this.dir, required this.tracks, this.narrator});

  String pathOf(AudioTrack t) => '$dir/${t.file}';
}

/// Audio packs for the Trip Wallet. Entitlement comes from my_audio_packs() (bought at web
/// checkout or bundled with the venue); files come from a short-lived signed R2 URL.
/// Nothing is sold in-app. See docs/AUDIO_PACKS.md for the zip format.
class AudioPacks {
  static Future<Directory> _root() async {
    final d = Directory('${(await getApplicationDocumentsDirectory()).path}/audio');
    if (!await d.exists()) await d.create(recursive: true);
    return d;
  }

  static Future<File> _index() async => File('${(await _root()).path}/index.json');

  /// bookingId -> [addonId]
  static Future<Map<String, List<String>>> _readIndex() async {
    final f = await _index();
    if (!await f.exists()) return {};
    try {
      final m = jsonDecode(await f.readAsString()) as Map<String, dynamic>;
      return m.map((k, v) => MapEntry(k, List<String>.from(v as List)));
    } catch (_) {
      return {};
    }
  }

  static Future<void> _writeIndex(Map<String, List<String>> m) async => (await _index()).writeAsString(jsonEncode(m));

  /// Packs already on the device for a booking (works offline).
  static Future<List<AudioPack>> forBooking(String bookingId) async {
    final ids = (await _readIndex())[bookingId] ?? const [];
    final out = <AudioPack>[];
    for (final id in ids) {
      final p = await _load(id);
      if (p != null) out.add(p);
    }
    return out;
  }

  static Future<AudioPack?> _load(String addonId) async {
    final dir = '${(await _root()).path}/$addonId';
    final mf = File('$dir/manifest.json');
    if (!await mf.exists()) return null;
    try {
      final m = jsonDecode(await mf.readAsString()) as Map<String, dynamic>;
      final tracks = (m['tracks'] as List)
          .map((t) => AudioTrack(t['file'] as String, (t['title'] ?? t['file']) as String, (t['duration_s'] as num?)?.toInt()))
          .where((t) => File('$dir/${t.file}').existsSync())
          .toList();
      return AudioPack(addonId: addonId, title: (m['title'] ?? 'Audio guide') as String, dir: dir, tracks: tracks, narrator: m['narrator'] as String?);
    } catch (_) {
      return null;
    }
  }

  /// Call when online (from Wallet.sync): downloads any entitled pack not yet on the device
  /// and removes packs whose booking is no longer in the wallet.
  static Future<void> sync(Set<String> walletBookingIds) async {
    final rows = await Api.myAudioPacks();
    final index = await _readIndex();
    final wanted = <String, List<String>>{};
    for (final r in rows) {
      if (!walletBookingIds.contains(r.bookingId)) continue;
      wanted.putIfAbsent(r.bookingId, () => []).add(r.addonId);
      if (await _load(r.addonId) != null) continue;
      try {
        await _download(r.addonId, r.bookingId);
      } catch (_) {
        // try again on the next sync
      }
    }
    await _writeIndex(wanted);
    // delete packs no booking references any more
    final keep = wanted.values.expand((e) => e).toSet();
    final old = index.values.expand((e) => e).toSet().difference(keep);
    for (final id in old) {
      final d = Directory('${(await _root()).path}/$id');
      if (await d.exists()) await d.delete(recursive: true);
    }
  }

  static Future<void> _download(String addonId, String bookingId) async {
    final url = await Api.audioPackUrl(addonId: addonId, bookingId: bookingId);
    final res = await http.get(Uri.parse(url));
    if (res.statusCode != 200) throw HttpException('audio_pack_${res.statusCode}');
    final archive = ZipDecoder().decodeBytes(res.bodyBytes);
    final root = await _root();
    final tmp = Directory('${root.path}/.$addonId.tmp');
    if (await tmp.exists()) await tmp.delete(recursive: true);
    await tmp.create();
    for (final f in archive.files) {
      if (!f.isFile) continue;
      final name = f.name;
      if (name.contains('/') || name.contains('\\') || name.contains('..')) continue; // root files only
      await File('${tmp.path}/$name').writeAsBytes(f.content as List<int>, flush: true);
    }
    if (!await File('${tmp.path}/manifest.json').exists()) {
      await tmp.delete(recursive: true);
      throw const FormatException('manifest_missing');
    }
    final dest = Directory('${root.path}/$addonId');
    if (await dest.exists()) await dest.delete(recursive: true);
    await tmp.rename(dest.path);
  }
}

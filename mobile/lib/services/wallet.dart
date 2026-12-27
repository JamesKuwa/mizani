import 'dart:convert';

import 'package:cryptography/cryptography.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import 'package:latlong2/latlong.dart';

import 'api.dart';
import 'audio_packs.dart';
import 'offline_map.dart';

/// Offline Trip Wallet. Vouchers are stored encrypted on-device (Android Keystore)
/// and verified locally with the server's Ed25519 public key, so they open with zero signal.
class WalletPass {
  final String bookingId, token, shortCode, venueName, passTitle, visitDate, holder;
  final int guests;
  final String? gatePhone, emergencyPhone, roadNotes;
  final double? lat, lng;

  WalletPass({
    required this.bookingId,
    required this.token,
    required this.shortCode,
    required this.venueName,
    required this.passTitle,
    required this.visitDate,
    required this.holder,
    required this.guests,
    this.gatePhone,
    this.emergencyPhone,
    this.roadNotes,
    this.lat,
    this.lng,
  });

  LatLng? get point => lat == null || lng == null ? null : LatLng(lat!, lng!);

  Map<String, dynamic> toJson() => {
        'bookingId': bookingId,
        'token': token,
        'shortCode': shortCode,
        'venueName': venueName,
        'passTitle': passTitle,
        'visitDate': visitDate,
        'holder': holder,
        'guests': guests,
        'gatePhone': gatePhone,
        'emergencyPhone': emergencyPhone,
        'roadNotes': roadNotes,
        'lat': lat,
        'lng': lng,
      };

  factory WalletPass.fromJson(Map<String, dynamic> j) => WalletPass(
        bookingId: j['bookingId'],
        token: j['token'],
        shortCode: j['shortCode'],
        venueName: j['venueName'],
        passTitle: j['passTitle'],
        visitDate: j['visitDate'],
        holder: j['holder'],
        guests: j['guests'],
        gatePhone: j['gatePhone'],
        emergencyPhone: j['emergencyPhone'],
        roadNotes: j['roadNotes'],
        lat: (j['lat'] as num?)?.toDouble(),
        lng: (j['lng'] as num?)?.toDouble(),
      );
}

class Wallet {
  static const _store = FlutterSecureStorage(aOptions: AndroidOptions(encryptedSharedPreferences: true));
  static const _kPasses = 'wallet_passes_v1';
  static const _kPub = 'voucher_pubkey_v1';

  static Future<List<WalletPass>> all() async {
    final raw = await _store.read(key: _kPasses);
    if (raw == null) return [];
    return (jsonDecode(raw) as List).map((e) => WalletPass.fromJson(e)).toList();
  }

  static Future<void> _save(List<WalletPass> list) =>
      _store.write(key: _kPasses, value: jsonEncode(list.map((e) => e.toJson()).toList()));

  /// Pull signed vouchers for every confirmed booking (call whenever online).
  static Future<void> sync() async {
    try {
      final pub = await Api.voucherPublicKey();
      await _store.write(key: _kPub, value: pub);
    } catch (_) {}
    final bookings = await Api.myBookings();
    final existing = {for (final p in await all()) p.bookingId: p};
    for (final b in bookings.where((b) => b.status == 'confirmed')) {
      if (existing.containsKey(b.id) && existing[b.id]!.point != null) continue;
      final Map<String, dynamic> v = existing.containsKey(b.id)
          ? <String, dynamic>{'token': existing[b.id]!.token, 'short_code': existing[b.id]!.shortCode, 'payload': {'n': existing[b.id]!.holder}}
          : await Api.voucher(b.id);
      LatLng? pt;
      try {
        pt = await Api.venueLatLng(b.venueId);
      } catch (_) {}
      existing[b.id] = WalletPass(
        bookingId: b.id,
        token: v['token'],
        shortCode: v['short_code'],
        venueName: b.venueName ?? '',
        passTitle: b.passTitle ?? '',
        visitDate: b.visitDate,
        holder: (v['payload'] as Map)['n'] ?? '',
        guests: b.guests,
        gatePhone: b.gatePhone,
        emergencyPhone: b.emergencyPhone,
        roadNotes: b.roadNotes,
        lat: pt?.latitude,
        lng: pt?.longitude,
      );
    }
    // drop redeemed/cancelled ones
    final keep = bookings.where((b) => b.status == 'confirmed').map((b) => b.id).toSet();
    final kept = existing.values.where((p) => keep.contains(p.bookingId)).toList();
    await _save(kept);
    // Offline map packs (route + tiles) for each pass, in the background.
    for (final p in kept) {
      final pt = p.point;
      if (pt != null) OfflineMap.downloadPack(bookingId: p.bookingId, venue: pt).catchError((_) {});
    }
    // Audio packs (bought at web checkout or bundled) for the passes we keep.
    await AudioPacks.sync(kept.map((p) => p.bookingId).toSet()).catchError((_) {});
  }

  /// Verifies a voucher offline. Returns false if tampered or the key isn't cached yet.
  static Future<bool> verify(String token) async {
    final pubB64 = await _store.read(key: _kPub);
    if (pubB64 == null) return false;
    final parts = token.split('.');
    if (parts.length != 2) return false;
    final algo = Ed25519();
    final pk = SimplePublicKey(base64.decode(pubB64), type: KeyPairType.ed25519);
    return algo.verify(
      base64Url.decode(base64Url.normalize(parts[0])),
      signature: Signature(base64Url.decode(base64Url.normalize(parts[1])), publicKey: pk),
    );
  }
}

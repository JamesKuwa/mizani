import 'package:latlong2/latlong.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:uuid/uuid.dart';

import '../models.dart';
import 'cache.dart';

final sb = Supabase.instance.client;

class FeedFilter {
  String origin; // nairobi | mombasa
  int? maxMinutes; // 60, 120, 180
  String? budget; // under_3k | 3k_10k | luxury
  String? road; // saloon | suv | four_by_four
  String? vibe;
  FeedFilter({this.origin = 'nairobi', this.maxMinutes, this.budget, this.road, this.vibe});
}

class Api {
  static Future<List<FeedVenue>> feed(FeedFilter f) async {
    var q = sb.from('feed_venues').select().eq('origin_slug', f.origin);
    if (f.maxMinutes != null) q = q.lte('drive_minutes', f.maxMinutes!);
    if (f.budget != null) q = q.eq('budget', f.budget!);
    if (f.road != null) {
      // a saloon-only filter excludes SUV/4x4 roads; SUV allows saloon + suv
      final allowed = switch (f.road) {
        'saloon' => ['saloon'],
        'suv' => ['saloon', 'suv'],
        _ => ['saloon', 'suv', 'four_by_four'],
      };
      q = q.inFilter('road', allowed);
    }
    if (f.vibe != null) q = q.contains('vibes', [f.vibe!]);
    final key = 'feed:${f.origin}:${f.maxMinutes}:${f.budget}:${f.road}:${f.vibe}';
    return Cache.netFirst<List<FeedVenue>>(
      key,
      () => q.order('drive_minutes'),
      (rows) => (rows as List).map<FeedVenue>((r) => FeedVenue.fromJson(Map<String, dynamic>.from(r as Map))).toList(),
    );
  }

  static Future<Venue> venue(String id) async {
    return Cache.netFirst<Venue>(
      'venue:$id',
      () => sb.from('venues').select('*, passes(*)').eq('id', id).single(),
      (r) => Venue.fromJson(Map<String, dynamic>.from(r as Map)),
    );
  }

  /// Venue coordinates come from the feed_venues view (PostGIS → lat/lng).
  static Future<LatLng?> venueLatLng(String venueId) async {
    final r = await sb.from('feed_venues').select('lat,lng').eq('id', venueId).limit(1).maybeSingle();
    if (r == null || r['lat'] == null) return null;
    return LatLng((r['lat'] as num).toDouble(), (r['lng'] as num).toDouble());
  }

  static Future<double?> usdKes() async {
    final r = await sb.from('fx_rates').select('usd_kes').order('day', ascending: false).limit(1).maybeSingle();
    return r == null ? null : (r['usd_kes'] as num).toDouble();
  }

  static Future<Booking> createBooking({
    required String passId,
    required DateTime date,
    required int guests,
    required String tier,
    String mode = 'solo',
    String? dropId,
    String? holderName,
  }) async {
    final r = await sb.rpc('create_booking', params: {
      'p_pass': passId,
      'p_visit_date': date.toIso8601String().substring(0, 10),
      'p_guests': guests,
      'p_quantity': 1,
      'p_tier': tier,
      'p_mode': mode,
      'p_drop': dropId,
      'p_holder_name': holderName,
    });
    return Booking.fromJson(r as Map<String, dynamic>);
  }

  /// shares: [{phone, name, share_kes(cents)}]; must sum to booking total.
  static Future<String> openSplit(String bookingId, List<Map<String, dynamic>> shares, {int hours = 6}) async {
    final r = await sb.rpc('open_split', params: {'p_booking': bookingId, 'p_shares': shares, 'p_hours': hours});
    return (r as Map<String, dynamic>)['share_code'] as String;
  }

  static Future<Map<String, dynamic>> stkPush({required String bookingId, required String phone}) async {
    final res = await sb.functions.invoke(
      'mpesa-stk',
      body: {'booking_id': bookingId, 'phone': phone},
      headers: {'Idempotency-Key': const Uuid().v4()},
    );
    return Map<String, dynamic>.from(res.data as Map);
  }

  static Future<String> paymentStatus(String paymentId) async {
    final r = await sb.from('payments').select('status').eq('id', paymentId).single();
    return r['status'] as String;
  }

  static Future<Booking> booking(String id) async {
    final r = await sb.from('bookings').select('*, passes(title), venues(name, gate_phone, emergency_phone, road_notes)').eq('id', id).single();
    return Booking.fromJson(r);
  }

  static Future<List<Booking>> myBookings() async {
    final uid = sb.auth.currentUser?.id;
    if (uid == null) return [];
    return Cache.netFirst<List<Booking>>(
      'bookings:$uid',
      () => sb
          .from('bookings')
          .select('*, passes(title), venues(name, gate_phone, emergency_phone, road_notes)')
          .eq('user_id', uid)
          .order('visit_date'),
      (r) => (r as List).map<Booking>((e) => Booking.fromJson(Map<String, dynamic>.from(e as Map))).toList(),
    );
  }

  static Future<Map<String, dynamic>> voucher(String bookingId) async {
    final res = await sb.functions.invoke('voucher', body: {'booking_id': bookingId});
    return Map<String, dynamic>.from(res.data as Map);
  }

  static Future<String> voucherPublicKey() async {
    final res = await sb.functions.invoke('voucher', method: HttpMethod.get);
    return (res.data as Map)['public_key'] as String;
  }

  /// Audio packs the traveller may download (bought at web checkout or bundled).
  static Future<List<AudioPackRow>> myAudioPacks() async {
    if (sb.auth.currentUser == null) return [];
    final r = await sb.rpc('my_audio_packs');
    return (r as List).map((e) => AudioPackRow.fromJson(Map<String, dynamic>.from(e as Map))).toList();
  }

  /// Short-lived signed URL for one pack's zip.
  static Future<String> audioPackUrl({required String addonId, required String bookingId}) async {
    final res = await sb.functions.invoke('audio-pack', body: {'addon_id': addonId, 'booking_id': bookingId});
    return (res.data as Map)['url'] as String;
  }

  static Future<List<DropItem>> liveDrops() async {
    final now = DateTime.now().toUtc().toIso8601String();
    final r = await sb
        .from('flash_drop_items')
        .select('*, flash_drops!inner(id,title,release_at,ends_at), passes(title, price_resident_kes, venue_id, venues(name))')
        .lte('flash_drops.release_at', now)
        .gte('flash_drops.ends_at', now);
    return r.map<DropItem>((e) => DropItem.fromJson(e)).toList();
  }
}

int _i(dynamic v) => v == null ? 0 : (v as num).toInt();

class FeedVenue {
  final String id, name, region, budget, road;
  final List<String> vibes;
  final int driveMinutes, fromPriceKes, signalSafaricom;
  final String? reelKey, thumbKey;
  final double lat, lng;

  FeedVenue.fromJson(Map<String, dynamic> j)
      : id = j['id'],
        name = j['name'],
        region = j['region_slug'],
        budget = j['budget'],
        road = j['road'],
        vibes = List<String>.from(j['vibes'] ?? []),
        driveMinutes = _i(j['drive_minutes']),
        fromPriceKes = _i(j['from_price_kes']),
        signalSafaricom = _i(j['signal_safaricom']),
        reelKey = j['reel_key'],
        thumbKey = j['thumb_key'],
        lat = (j['lat'] as num?)?.toDouble() ?? 0,
        lng = (j['lng'] as num?)?.toDouble() ?? 0;

  String get driveLabel {
    final h = driveMinutes ~/ 60, m = driveMinutes % 60;
    return h == 0 ? '${m}m drive' : (m == 0 ? '${h}h drive' : '${h}h ${m}m drive');
  }
}

class Pass {
  final String id, title, kind;
  final String? description;
  final int minGuests, maxGuests, priceResidentKes;
  final int? priceNonresUsd;
  final bool gateFees, meals, activities, groupEligible;
  final List<String> inclusions, exclusions;

  Pass.fromJson(Map<String, dynamic> j)
      : id = j['id'],
        title = j['title'],
        kind = j['kind'],
        description = j['description'],
        minGuests = _i(j['min_guests']),
        maxGuests = _i(j['max_guests']),
        priceResidentKes = _i(j['price_resident_kes']),
        priceNonresUsd = j['price_nonres_usd'] == null ? null : _i(j['price_nonres_usd']),
        gateFees = j['includes_gate_fees'] == true,
        meals = j['includes_meals'] == true,
        activities = j['includes_activities'] == true,
        groupEligible = j['group_eligible'] == true,
        inclusions = List<String>.from(j['inclusions'] ?? []),
        exclusions = List<String>.from(j['exclusions'] ?? []);
}

class Venue {
  final String id, name, region, road;
  final String? description, roadNotes, parkingNotes, bestSeason, gatePhone;
  final int? signalSafaricom, signalAirtel;
  final List<Pass> passes;

  Venue.fromJson(Map<String, dynamic> j)
      : id = j['id'],
        name = j['name'],
        region = j['region_slug'],
        road = j['road'],
        description = j['description'],
        roadNotes = j['road_notes'],
        parkingNotes = j['parking_notes'],
        bestSeason = j['best_season'],
        gatePhone = j['gate_phone'],
        signalSafaricom = j['signal_safaricom'],
        signalAirtel = j['signal_airtel'],
        passes = ((j['passes'] ?? []) as List).map((p) => Pass.fromJson(p)).where((p) => true).toList();
}

class Booking {
  final String id, shortCode, status, mode, tier, visitDate, venueId;
  final int guests, totalKes, feesKes, paidKes;
  final String? passTitle, venueName, gatePhone, emergencyPhone, roadNotes;

  Booking.fromJson(Map<String, dynamic> j)
      : id = j['id'],
        shortCode = j['short_code'],
        status = j['status'],
        mode = j['mode'],
        tier = j['tier'],
        visitDate = j['visit_date'],
        venueId = j['venue_id'] ?? '',
        guests = _i(j['guests']),
        totalKes = _i(j['total_kes']),
        feesKes = _i(j['fees_kes']),
        paidKes = _i(j['paid_kes']),
        passTitle = (j['passes'] as Map?)?['title'],
        venueName = (j['venues'] as Map?)?['name'],
        gatePhone = (j['venues'] as Map?)?['gate_phone'],
        emergencyPhone = (j['venues'] as Map?)?['emergency_phone'],
        roadNotes = (j['venues'] as Map?)?['road_notes'];

  int get dueKes => totalKes + feesKes - paidKes;
}

class DropItem {
  final String dropId, dropTitle, passId, passTitle, venueName, visitDate;
  final int discountBps, quantity, claimed, basePriceKes;
  final DateTime endsAt;

  DropItem.fromJson(Map<String, dynamic> j)
      : dropId = j['drop_id'],
        dropTitle = j['flash_drops']['title'],
        endsAt = DateTime.parse(j['flash_drops']['ends_at']),
        passId = j['pass_id'],
        passTitle = j['passes']['title'],
        venueName = j['passes']['venues']?['name'] ?? '',
        visitDate = j['visit_date'],
        discountBps = _i(j['discount_bps']),
        quantity = _i(j['quantity']),
        claimed = _i(j['claimed']),
        basePriceKes = _i(j['passes']['price_resident_kes']);

  int get left => quantity - claimed;
  int get dropPriceKes => basePriceKes - basePriceKes * discountBps ~/ 10000;
}

class AudioPackRow {
  final String addonId, bookingId, title;
  final bool bundled;
  AudioPackRow.fromJson(Map<String, dynamic> j)
      : addonId = j['addon_id'],
        bookingId = j['booking_id'],
        title = j['title'] ?? 'Audio guide',
        bundled = j['bundled'] == true;
}

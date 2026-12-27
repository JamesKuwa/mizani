import 'dart:convert';
import 'dart:io';
import 'dart:math' as math;

import 'package:flutter/painting.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:http/http.dart' as http;
import 'package:latlong2/latlong.dart';
import 'package:path_provider/path_provider.dart';

import '../config.dart';

/// Where trips start from. Coast venues route from Mombasa, the rest from Nairobi.
class Origin {
  final String slug, name;
  final LatLng point;
  const Origin(this.slug, this.name, this.point);
  static const nairobi = Origin('nairobi', 'Nairobi', LatLng(-1.2921, 36.8219));
  static const mombasa = Origin('mombasa', 'Mombasa', LatLng(-4.0435, 39.6682));
  static Origin forVenue(LatLng v) => v.longitude > 38.5 ? mombasa : nairobi;
}

class RouteInfo {
  final List<LatLng> points;
  final int minutes;
  final double km;
  RouteInfo(this.points, this.minutes, this.km);

  Map<String, dynamic> toJson() => {
        'p': points.map((e) => [e.longitude, e.latitude]).toList(),
        'min': minutes,
        'km': km,
      };
  factory RouteInfo.fromJson(Map<String, dynamic> j) => RouteInfo(
        (j['p'] as List).map((e) => LatLng((e[1] as num).toDouble(), (e[0] as num).toDouble())).toList(),
        j['min'] as int,
        (j['km'] as num).toDouble(),
      );
}

/// Offline map packs for the Trip Wallet: Mapbox raster tiles around the venue plus
/// the driving route from the origin city, saved to app storage so they open with no signal.
class OfflineMap {
  static const _venueZooms = [11, 12, 13, 14, 15];
  static const _routeZooms = [8, 9, 10, 11];
  static const _maxTiles = 450;

  static Directory? _dir;
  static Future<Directory> _root() async {
    _dir ??= Directory('${(await getApplicationSupportDirectory()).path}/maps');
    return _dir!;
  }

  static String tileUrl(int z, int x, int y) =>
      'https://api.mapbox.com/styles/v1/${Config.mapStyle}/tiles/256/$z/$x/$y@2x?access_token=${Config.mapboxToken}';

  static String _tilePath(String root, int z, int x, int y) => '$root/tiles/$z/$x/$y.png';

  static int _x(double lng, int z) => ((lng + 180) / 360 * (1 << z)).floor();
  static int _y(double lat, int z) {
    final r = lat * math.pi / 180;
    return ((1 - math.log(math.tan(r) + 1 / math.cos(r)) / math.pi) / 2 * (1 << z)).floor();
  }

  static Future<File> _routeFile(String bookingId) async => File('${(await _root()).path}/routes/$bookingId.json');

  static Future<RouteInfo?> cachedRoute(String bookingId) async {
    final f = await _routeFile(bookingId);
    if (!await f.exists()) return null;
    return RouteInfo.fromJson(jsonDecode(await f.readAsString()));
  }

  static Future<RouteInfo?> fetchRoute(LatLng from, LatLng to) async {
    if (Config.mapboxToken.isEmpty) return null;
    final uri = Uri.parse('https://api.mapbox.com/directions/v5/mapbox/driving/'
        '${from.longitude},${from.latitude};${to.longitude},${to.latitude}'
        '?geometries=geojson&overview=simplified&access_token=${Config.mapboxToken}');
    final res = await http.get(uri).timeout(const Duration(seconds: 20));
    if (res.statusCode != 200) return null;
    final routes = (jsonDecode(res.body)['routes'] as List?) ?? [];
    if (routes.isEmpty) return null;
    final r = routes.first;
    final coords = (r['geometry']['coordinates'] as List)
        .map((c) => LatLng((c[1] as num).toDouble(), (c[0] as num).toDouble()))
        .toList();
    return RouteInfo(coords, ((r['duration'] as num) / 60).round(), (r['distance'] as num) / 1000);
  }

  /// Download the pack for one booking. Safe to call repeatedly; existing tiles are skipped.
  static Future<void> downloadPack({required String bookingId, required LatLng venue}) async {
    if (Config.mapboxToken.isEmpty) return;
    final root = (await _root()).path;
    var route = await cachedRoute(bookingId);
    if (route == null) {
      route = await fetchRoute(Origin.forVenue(venue).point, venue);
      if (route != null) {
        final f = await _routeFile(bookingId);
        await f.parent.create(recursive: true);
        await f.writeAsString(jsonEncode(route.toJson()));
      }
    }

    final tiles = <String>{};
    const d = 0.04; // ~4.5 km around the venue
    for (final z in _venueZooms) {
      for (var x = _x(venue.longitude - d, z); x <= _x(venue.longitude + d, z); x++) {
        for (var y = _y(venue.latitude + d, z); y <= _y(venue.latitude - d, z); y++) {
          tiles.add('$z/$x/$y');
        }
      }
    }
    if (route != null) {
      for (final z in _routeZooms) {
        for (final p in route.points) {
          tiles.add('$z/${_x(p.longitude, z)}/${_y(p.latitude, z)}');
        }
      }
    }

    final client = http.Client();
    try {
      for (final t in tiles.take(_maxTiles)) {
        final parts = t.split('/').map(int.parse).toList();
        final f = File(_tilePath(root, parts[0], parts[1], parts[2]));
        if (await f.exists()) continue;
        try {
          final res = await client.get(Uri.parse(tileUrl(parts[0], parts[1], parts[2]))).timeout(const Duration(seconds: 15));
          if (res.statusCode == 200) {
            await f.parent.create(recursive: true);
            await f.writeAsBytes(res.bodyBytes);
          }
        } catch (_) {}
      }
    } finally {
      client.close();
    }
  }

  static Future<OfflineTileProvider> tileProvider() async => OfflineTileProvider((await _root()).path);
}

/// Serves saved tiles first and falls back to the network.
class OfflineTileProvider extends TileProvider {
  final String root;
  OfflineTileProvider(this.root);

  @override
  ImageProvider getImage(TileCoordinates c, TileLayer options) {
    final f = File(OfflineMap._tilePath(root, c.z, c.x, c.y));
    if (f.existsSync()) return FileImage(f);
    return NetworkImage(OfflineMap.tileUrl(c.z, c.x, c.y));
  }
}

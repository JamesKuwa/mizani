import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';
import 'package:url_launcher/url_launcher.dart';

import '../config.dart';
import '../services/offline_map.dart';
import '../theme.dart';

/// Venue map with an optional driving route. Uses saved tiles when offline.
class VenueMap extends StatelessWidget {
  final LatLng venue;
  final RouteInfo? route;
  final double height;
  const VenueMap({super.key, required this.venue, this.route, this.height = 220});

  @override
  Widget build(BuildContext context) {
    if (Config.mapboxToken.isEmpty) return const SizedBox.shrink();
    return FutureBuilder<OfflineTileProvider>(
      future: OfflineMap.tileProvider(),
      builder: (context, snap) {
        if (!snap.hasData) return SizedBox(height: height);
        final pts = route?.points ?? const <LatLng>[];
        final fit = pts.length > 1
            ? CameraFit.coordinates(coordinates: [...pts, venue], padding: const EdgeInsets.all(28))
            : null;
        return ClipRRect(
          borderRadius: BorderRadius.circular(14),
          child: SizedBox(
            height: height,
            child: FlutterMap(
              options: MapOptions(
                initialCenter: venue,
                initialZoom: 13,
                initialCameraFit: fit,
                interactionOptions: const InteractionOptions(flags: InteractiveFlag.all & ~InteractiveFlag.rotate),
              ),
              children: [
                TileLayer(
                  urlTemplate: 'https://api.mapbox.com/styles/v1/${Config.mapStyle}/tiles/256/{z}/{x}/{y}@2x?access_token=${Config.mapboxToken}',
                  tileProvider: snap.data!,
                  userAgentPackageName: 'ke.mizani.app',
                ),
                if (pts.length > 1)
                  PolylineLayer(polylines: [Polyline(points: pts, strokeWidth: 4, color: mizaniGreen)]),
                MarkerLayer(markers: [
                  Marker(point: venue, width: 40, height: 40, child: const Icon(Icons.location_on, color: Colors.redAccent, size: 40)),
                ]),
                RichAttributionWidget(attributions: [
                  TextSourceAttribution('© Mapbox'),
                  TextSourceAttribution('© OpenStreetMap'),
                ]),
              ],
            ),
          ),
        );
      },
    );
  }
}

/// Opens turn-by-turn directions in Google Maps (works with the phone's own offline maps).
Future<void> openDirections(LatLng to) => launchUrl(
      Uri.parse('https://www.google.com/maps/dir/?api=1&destination=${to.latitude},${to.longitude}'),
      mode: LaunchMode.externalApplication,
    );

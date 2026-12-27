import 'package:flutter/material.dart';
import 'package:latlong2/latlong.dart';

import '../models.dart';
import '../services/api.dart';
import '../theme.dart';
import '../widgets/venue_map.dart';
import 'checkout_screen.dart';

class VenueScreen extends StatefulWidget {
  final String venueId;
  const VenueScreen({super.key, required this.venueId});
  @override
  State<VenueScreen> createState() => _VenueScreenState();
}

class _VenueScreenState extends State<VenueScreen> {
  Venue? venue;
  double? fx;
  LatLng? point;
  bool resident = true;
  String? error;

  @override
  void initState() {
    super.initState();
    Future.wait([Api.venue(widget.venueId), Api.usdKes()]).then((r) {
      setState(() {
        venue = r[0] as Venue;
        fx = r[1] as double?;
      });
    }).catchError((_) => setState(() => error = 'Couldn\'t load this getaway.'));
    Api.venueLatLng(widget.venueId).then((p) {
      if (mounted) setState(() => point = p);
    }).catchError((_) {});
  }

  @override
  Widget build(BuildContext context) {
    final v = venue;
    return Scaffold(
      appBar: AppBar(title: Text(v?.name ?? '')),
      body: error != null
          ? Center(child: Text(error!))
          : v == null
              ? const Center(child: CircularProgressIndicator())
              : ListView(padding: const EdgeInsets.all(16), children: [
                  if (point != null) ...[
                    VenueMap(venue: point!),
                    Align(
                      alignment: Alignment.centerRight,
                      child: TextButton.icon(onPressed: () => openDirections(point!), icon: const Icon(Icons.directions), label: const Text('Directions')),
                    ),
                  ],
                  if (v.description != null) Text(v.description!, style: Theme.of(context).textTheme.bodyLarge),
                  const SizedBox(height: 16),
                  SegmentedButton<bool>(
                    segments: const [
                      ButtonSegment(value: true, label: Text('Resident (KES)')),
                      ButtonSegment(value: false, label: Text('Non-resident (USD)')),
                    ],
                    selected: {resident},
                    onSelectionChanged: (s) => setState(() => resident = s.first),
                  ),
                  const SizedBox(height: 16),
                  Text('Ground truth', style: Theme.of(context).textTheme.titleMedium),
                  const SizedBox(height: 8),
                  _fact(Icons.alt_route, 'Last mile', v.roadNotes ?? '—'),
                  _fact(Icons.signal_cellular_alt, 'Signal', 'Safaricom ${v.signalSafaricom ?? '?'}/5 · Airtel ${v.signalAirtel ?? '?'}/5'),
                  _fact(Icons.local_parking, 'Parking', v.parkingNotes ?? '—'),
                  _fact(Icons.wb_sunny_outlined, 'Best season', v.bestSeason ?? '—'),
                  const SizedBox(height: 16),
                  Text('Passes', style: Theme.of(context).textTheme.titleMedium),
                  const SizedBox(height: 8),
                  ...v.passes.map((p) => _PassCard(p: p, resident: resident, fx: fx, venue: v)),
                ]),
    );
  }

  Widget _fact(IconData i, String k, String val) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 4),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Icon(i, size: 18, color: mizaniGreen),
          const SizedBox(width: 8),
          SizedBox(width: 90, child: Text(k, style: const TextStyle(fontWeight: FontWeight.w600))),
          Expanded(child: Text(val)),
        ]),
      );
}

class _PassCard extends StatelessWidget {
  final Pass p;
  final bool resident;
  final double? fx;
  final Venue venue;
  const _PassCard({required this.p, required this.resident, required this.fx, required this.venue});

  @override
  Widget build(BuildContext context) {
    final available = resident || p.priceNonresUsd != null;
    String price;
    if (resident) {
      price = kes(p.priceResidentKes);
    } else if (p.priceNonresUsd == null) {
      price = 'Residents only';
    } else {
      final approxKes = fx == null ? '' : ' (≈ ${kes(p.priceNonresUsd! * fx!)})';
      price = '${usd(p.priceNonresUsd!)}$approxKes';
    }
    Widget inc(bool yes, String label) => Row(mainAxisSize: MainAxisSize.min, children: [
          Icon(yes ? Icons.check_circle : Icons.cancel, size: 16, color: yes ? mizaniGreen : Colors.redAccent),
          const SizedBox(width: 4),
          Text(label),
        ]);
    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(p.title, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
          const SizedBox(height: 4),
          Text(price, style: const TextStyle(fontSize: 16, color: mizaniGreen, fontWeight: FontWeight.w600)),
          const SizedBox(height: 8),
          Wrap(spacing: 12, runSpacing: 4, children: [inc(p.gateFees, 'Gate fees'), inc(p.meals, 'Meals'), inc(p.activities, 'Activities')]),
          if (p.inclusions.isNotEmpty) ...[const SizedBox(height: 6), Text('Includes: ${p.inclusions.join(', ')}')],
          if (p.exclusions.isNotEmpty) Text('Not included: ${p.exclusions.join(', ')}'),
          const SizedBox(height: 4),
          Text('${p.minGuests == p.maxGuests ? p.maxGuests : '${p.minGuests}–${p.maxGuests}'} guests${p.groupEligible ? ' · Split-pay & chama OK' : ''}',
              style: Theme.of(context).textTheme.bodySmall),
          const SizedBox(height: 12),
          FilledButton(
            onPressed: available
                ? () => Navigator.push(
                      context,
                      MaterialPageRoute(builder: (_) => CheckoutScreen(pass: p, venueName: venue.name, tier: resident ? 'resident' : 'non_resident', fx: fx)),
                    )
                : null,
            child: const Text('Book this pass'),
          ),
        ]),
      ),
    );
  }
}

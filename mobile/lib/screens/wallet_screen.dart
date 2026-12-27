import 'package:flutter/material.dart';
import 'package:qr_flutter/qr_flutter.dart';
import 'package:url_launcher/url_launcher.dart';

import '../services/offline_map.dart';
import '../services/wallet.dart';
import '../theme.dart';
import '../widgets/audio_pack_player.dart';
import '../widgets/venue_map.dart';

/// Trip Wallet: everything here opens with zero signal.
class WalletScreen extends StatefulWidget {
  const WalletScreen({super.key});
  @override
  State<WalletScreen> createState() => _WalletScreenState();
}

class _WalletScreenState extends State<WalletScreen> {
  List<WalletPass> passes = [];
  bool syncing = false;
  String? note;

  @override
  void initState() {
    super.initState();
    _loadLocal();
    _sync();
  }

  Future<void> _loadLocal() async {
    final p = await Wallet.all();
    if (mounted) setState(() => passes = p);
  }

  Future<void> _sync() async {
    setState(() {
      syncing = true;
      note = null;
    });
    try {
      await Wallet.sync();
      note = null;
    } catch (_) {
      note = 'Offline: showing saved passes.';
    }
    await _loadLocal();
    if (mounted) setState(() => syncing = false);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Trip Wallet'), actions: [
        IconButton(onPressed: syncing ? null : _sync, icon: syncing ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2)) : const Icon(Icons.sync)),
      ]),
      body: RefreshIndicator(
        onRefresh: _sync,
        child: ListView(padding: const EdgeInsets.all(16), children: [
          if (note != null) Padding(padding: const EdgeInsets.only(bottom: 8), child: Text(note!, style: const TextStyle(color: Colors.black54))),
          if (passes.isEmpty)
            const Padding(
              padding: EdgeInsets.only(top: 80),
              child: Text('No passes yet. Book a getaway and your offline pass lands here.', textAlign: TextAlign.center),
            ),
          ...passes.map((p) => Card(
                child: ListTile(
                  leading: const Icon(Icons.qr_code_2, color: mizaniGreen, size: 36),
                  title: Text(p.venueName),
                  subtitle: Text('${p.passTitle}\n${p.visitDate} · ${p.guests} guests'),
                  isThreeLine: true,
                  onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => PassScreen(pass: p))),
                ),
              )),
        ]),
      ),
    );
  }
}

class PassScreen extends StatelessWidget {
  final WalletPass pass;
  const PassScreen({super.key, required this.pass});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text(pass.venueName)),
      body: ListView(padding: const EdgeInsets.all(24), children: [
        FutureBuilder<bool>(
          future: Wallet.verify(pass.token),
          builder: (_, s) => Row(mainAxisAlignment: MainAxisAlignment.center, children: [
            Icon(s.data == true ? Icons.verified : Icons.help_outline, color: s.data == true ? mizaniGreen : Colors.orange, size: 18),
            const SizedBox(width: 6),
            Text(s.data == true ? 'Signed pass, verified offline' : 'Checking signature…'),
          ]),
        ),
        const SizedBox(height: 16),
        Center(
          child: Container(
            color: Colors.white,
            padding: const EdgeInsets.all(12),
            child: QrImageView(data: pass.token, size: 260, errorCorrectionLevel: QrErrorCorrectLevel.M),
          ),
        ),
        const SizedBox(height: 12),
        Center(child: SelectableText(pass.shortCode, style: const TextStyle(fontSize: 28, letterSpacing: 4, fontWeight: FontWeight.w700))),
        const Center(child: Text('Backup code if the scanner can\'t read the QR')),
        const SizedBox(height: 24),
        Text(pass.passTitle, style: Theme.of(context).textTheme.titleMedium),
        Text('${pass.visitDate} · ${pass.guests} guests · ${pass.holder}'),
        if (pass.point != null) ...[
          const SizedBox(height: 16),
          FutureBuilder<RouteInfo?>(
            future: OfflineMap.cachedRoute(pass.bookingId),
            builder: (_, s) => Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(
                s.data == null
                    ? 'Map (saves for offline after sync)'
                    : 'From ${Origin.forVenue(pass.point!).name}: ${s.data!.km.toStringAsFixed(0)} km, about ${s.data!.minutes ~/ 60}h ${s.data!.minutes % 60}m',
                style: const TextStyle(fontWeight: FontWeight.w600),
              ),
              const SizedBox(height: 8),
              VenueMap(venue: pass.point!, route: s.data, height: 240),
              TextButton.icon(onPressed: () => openDirections(pass.point!), icon: const Icon(Icons.directions), label: const Text('Turn-by-turn in Google Maps')),
            ]),
          ),
        ],
        AudioPackList(bookingId: pass.bookingId),
        if (pass.roadNotes != null) ...[const SizedBox(height: 16), const Text('Last mile', style: TextStyle(fontWeight: FontWeight.w600)), Text(pass.roadNotes!)],
        const SizedBox(height: 16),
        if (pass.gatePhone != null)
          OutlinedButton.icon(onPressed: () => launchUrl(Uri.parse('tel:${pass.gatePhone}')), icon: const Icon(Icons.call), label: const Text('Call the gate')),
        if (pass.emergencyPhone != null)
          OutlinedButton.icon(onPressed: () => launchUrl(Uri.parse('tel:${pass.emergencyPhone}')), icon: const Icon(Icons.emergency), label: const Text('Emergency contact')),
      ]),
    );
  }
}

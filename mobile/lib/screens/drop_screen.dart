import 'dart:async';

import 'package:flutter/material.dart';

import '../models.dart';
import '../services/api.dart';
import '../theme.dart';
import 'checkout_screen.dart';

/// Thursday Weekend Drop: countdown to Thu 12:00 EAT, then live deals with remaining counts.
class DropScreen extends StatefulWidget {
  const DropScreen({super.key});
  @override
  State<DropScreen> createState() => _DropScreenState();
}

class _DropScreenState extends State<DropScreen> {
  List<DropItem> items = [];
  bool loading = true;
  late Timer _tick;

  @override
  void initState() {
    super.initState();
    _load();
    _tick = Timer.periodic(const Duration(seconds: 1), (_) => setState(() {}));
  }

  @override
  void dispose() {
    _tick.cancel();
    super.dispose();
  }

  Future<void> _load() async {
    try {
      final r = await Api.liveDrops();
      setState(() => items = r);
    } catch (_) {}
    if (mounted) setState(() => loading = false);
  }

  /// Next Thursday 12:00 in Africa/Nairobi (UTC+3, no DST) as a UTC instant.
  DateTime _nextDrop() {
    final nowEat = DateTime.now().toUtc().add(const Duration(hours: 3));
    var d = DateTime.utc(nowEat.year, nowEat.month, nowEat.day, 12);
    while (d.weekday != DateTime.thursday || !d.isAfter(nowEat)) {
      d = d.add(const Duration(days: 1));
    }
    return d.subtract(const Duration(hours: 3));
  }

  @override
  Widget build(BuildContext context) {
    final left = _nextDrop().difference(DateTime.now().toUtc());
    String two(int n) => n.toString().padLeft(2, '0');
    final countdown = '${left.inDays}d ${two(left.inHours % 24)}h ${two(left.inMinutes % 60)}m ${two(left.inSeconds % 60)}s';

    return Scaffold(
      appBar: AppBar(title: const Text('The Weekend Drop')),
      body: RefreshIndicator(
        onRefresh: _load,
        child: ListView(padding: const EdgeInsets.all(16), children: [
          Card(
            color: mizaniGreen,
            child: Padding(
              padding: const EdgeInsets.all(20),
              child: Column(children: [
                const Text('Next drop · Thursday 12:00 noon', style: TextStyle(color: Colors.white70)),
                const SizedBox(height: 8),
                Text(countdown, style: const TextStyle(color: Colors.white, fontSize: 28, fontWeight: FontWeight.w700)),
              ]),
            ),
          ),
          const SizedBox(height: 16),
          if (loading) const Center(child: CircularProgressIndicator()),
          if (!loading && items.isEmpty) const Text('No live deals right now. We\'ll ping you when the next drop goes live.', textAlign: TextAlign.center),
          ...items.map((d) => Card(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(d.venueName, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
                    Text('${d.passTitle} · ${d.visitDate}'),
                    const SizedBox(height: 6),
                    Row(children: [
                      Text(kes(d.dropPriceKes), style: const TextStyle(fontSize: 18, color: mizaniGreen, fontWeight: FontWeight.w700)),
                      const SizedBox(width: 8),
                      Text(kes(d.basePriceKes), style: const TextStyle(decoration: TextDecoration.lineThrough, color: Colors.black45)),
                      const Spacer(),
                      Text(d.left > 0 ? '${d.left} left' : 'Sold out', style: TextStyle(color: d.left > 0 ? Colors.redAccent : Colors.black45, fontWeight: FontWeight.w600)),
                    ]),
                    const SizedBox(height: 8),
                    FilledButton(
                      onPressed: d.left <= 0
                          ? null
                          : () async {
                              final v = await Api.venue((await sb.from('passes').select('venue_id').eq('id', d.passId).single())['venue_id']);
                              final pass = v.passes.firstWhere((p) => p.id == d.passId);
                              if (!context.mounted) return;
                              Navigator.push(
                                context,
                                MaterialPageRoute(
                                  builder: (_) => CheckoutScreen(pass: pass, venueName: d.venueName, tier: 'resident', dropId: d.dropId, fixedDate: DateTime.parse(d.visitDate)),
                                ),
                              );
                            },
                      child: const Text('Grab it'),
                    ),
                  ]),
                ),
              )),
        ]),
      ),
    );
  }
}

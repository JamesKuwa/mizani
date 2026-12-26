import 'package:flutter/material.dart';
import 'package:video_player/video_player.dart';

import '../config.dart';
import '../models.dart';
import '../services/api.dart';
import '../theme.dart';
import 'venue_screen.dart';

/// Full-screen vertical 15s reels. Keeps the current + next reel initialised (preload).
class FeedScreen extends StatefulWidget {
  const FeedScreen({super.key});
  @override
  State<FeedScreen> createState() => _FeedScreenState();
}

class _FeedScreenState extends State<FeedScreen> {
  final filter = FeedFilter();
  List<FeedVenue> items = [];
  bool loading = true;
  String? error;
  int current = 0;
  final Map<int, VideoPlayerController> _ctrls = {};

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      loading = true;
      error = null;
    });
    try {
      final r = await Api.feed(filter);
      for (final c in _ctrls.values) {
        c.dispose();
      }
      _ctrls.clear();
      setState(() {
        items = r;
        current = 0;
      });
      _warm(0);
    } catch (e) {
      setState(() => error = 'Couldn\'t load the feed. Pull to retry.');
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  void _warm(int i) {
    for (final idx in [i, i + 1]) {
      if (idx >= items.length || _ctrls.containsKey(idx)) continue;
      final url = Config.media(items[idx].reelKey);
      if (url.isEmpty) continue;
      final c = VideoPlayerController.networkUrl(Uri.parse(url));
      _ctrls[idx] = c;
      c.initialize().then((_) {
        c.setLooping(true);
        c.setVolume(0);
        if (idx == current) c.play();
        if (mounted) setState(() {});
      });
    }
    // free far-away players to save memory
    for (final k in _ctrls.keys.toList()) {
      if (k < i - 1 || k > i + 2) _ctrls.remove(k)?.dispose();
    }
  }

  void _onPage(int i) {
    _ctrls[current]?.pause();
    setState(() => current = i);
    _ctrls[i]?.play();
    _warm(i);
  }

  @override
  void dispose() {
    for (final c in _ctrls.values) {
      c.dispose();
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.black,
      body: Stack(children: [
        if (loading)
          const Center(child: CircularProgressIndicator())
        else if (error != null)
          Center(child: TextButton(onPressed: _load, child: Text(error!, style: const TextStyle(color: Colors.white))))
        else if (items.isEmpty)
          Center(
            child: Padding(
              padding: const EdgeInsets.all(32),
              child: Text('No getaways match these filters yet.', textAlign: TextAlign.center, style: TextStyle(color: Colors.white.withValues(alpha: .8))),
            ),
          )
        else
          PageView.builder(
            scrollDirection: Axis.vertical,
            itemCount: items.length,
            onPageChanged: _onPage,
            itemBuilder: (_, i) => _Reel(v: items[i], ctrl: _ctrls[i]),
          ),
        SafeArea(child: _FilterBar(filter: filter, onChanged: _load)),
      ]),
    );
  }
}

class _Reel extends StatelessWidget {
  final FeedVenue v;
  final VideoPlayerController? ctrl;
  const _Reel({required this.v, this.ctrl});

  @override
  Widget build(BuildContext context) {
    final ready = ctrl?.value.isInitialized ?? false;
    final thumb = Config.media(v.thumbKey);
    return GestureDetector(
      onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => VenueScreen(venueId: v.id))),
      child: Stack(fit: StackFit.expand, children: [
        if (ready)
          FittedBox(fit: BoxFit.cover, child: SizedBox(width: ctrl!.value.size.width, height: ctrl!.value.size.height, child: VideoPlayer(ctrl!)))
        else if (thumb.isNotEmpty)
          Image.network(thumb, fit: BoxFit.cover, errorBuilder: (_, __, ___) => const ColoredBox(color: mizaniGreen))
        else
          const ColoredBox(color: mizaniGreen),
        const DecoratedBox(
          decoration: BoxDecoration(gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [Colors.transparent, Colors.black87], stops: [.55, 1])),
        ),
        Positioned(
          left: 16,
          right: 16,
          bottom: 24,
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(children: [
              const Icon(Icons.verified, color: mizaniSun, size: 18),
              const SizedBox(width: 6),
              Text('Verified by Mizani', style: TextStyle(color: Colors.white.withValues(alpha: .9), fontSize: 12)),
            ]),
            const SizedBox(height: 6),
            Text(v.name, style: const TextStyle(color: Colors.white, fontSize: 24, fontWeight: FontWeight.w700)),
            const SizedBox(height: 6),
            Wrap(spacing: 8, runSpacing: 6, children: [
              _chip(Icons.directions_car, v.driveLabel),
              _chip(Icons.sell_outlined, 'From ${kes(v.fromPriceKes)}'),
              _chip(Icons.signal_cellular_alt, 'Safaricom ${v.signalSafaricom}/5'),
              _chip(Icons.alt_route, switch (v.road) { 'saloon' => 'Saloon OK', 'suv' => 'SUV advised', _ => '4x4 only' }),
            ]),
          ]),
        ),
      ]),
    );
  }

  Widget _chip(IconData i, String t) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
        decoration: BoxDecoration(color: Colors.black45, borderRadius: BorderRadius.circular(20)),
        child: Row(mainAxisSize: MainAxisSize.min, children: [Icon(i, color: Colors.white, size: 14), const SizedBox(width: 4), Text(t, style: const TextStyle(color: Colors.white, fontSize: 12))]),
      );
}

class _FilterBar extends StatelessWidget {
  final FeedFilter filter;
  final VoidCallback onChanged;
  const _FilterBar({required this.filter, required this.onChanged});

  @override
  Widget build(BuildContext context) {
    Widget pick<T>(String label, T? value, Map<T?, String> options, void Function(T?) set) => Padding(
          padding: const EdgeInsets.only(right: 8),
          child: PopupMenuButton<T?>(
            onSelected: (v) {
              set(v);
              onChanged();
            },
            itemBuilder: (_) => options.entries.map((e) => PopupMenuItem<T?>(value: e.key, child: Text(e.value))).toList(),
            child: Chip(
              backgroundColor: value == null ? Colors.black45 : mizaniSun,
              side: BorderSide.none,
              label: Text(value == null ? label : options[value]!, style: TextStyle(color: value == null ? Colors.white : Colors.black)),
            ),
          ),
        );

    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      child: Row(children: [
        pick<String>('From', filter.origin, {'nairobi': 'From Nairobi', 'mombasa': 'From Mombasa'}, (v) => filter.origin = v ?? 'nairobi'),
        pick<int>('Drive time', filter.maxMinutes, {null: 'Any distance', 60: '< 1 hour', 120: '< 2 hours', 180: '< 3 hours'}, (v) => filter.maxMinutes = v),
        pick<String>('Budget', filter.budget, {null: 'Any budget', 'under_3k': 'Under KES 3k', '3k_10k': 'KES 3k–10k', 'luxury': 'Luxury'}, (v) => filter.budget = v),
        pick<String>('My car', filter.road, {null: 'Any car', 'saloon': 'Saloon', 'suv': 'SUV', 'four_by_four': '4x4'}, (v) => filter.road = v),
        pick<String>('Vibe', filter.vibe, {
          null: 'Any vibe',
          'romantic': 'Romantic',
          'family': 'Family',
          'group_villa': 'Group villa',
          'workation': 'Workation',
          'adventure': 'Adventure',
          'culture': 'Culture',
        }, (v) => filter.vibe = v),
      ]),
    );
  }
}

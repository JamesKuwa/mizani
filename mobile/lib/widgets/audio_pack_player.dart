import 'package:flutter/material.dart';
import 'package:just_audio/just_audio.dart';

import '../services/audio_packs.dart';
import '../theme.dart';

/// Offline player for the audio packs saved with a pass.
class AudioPackList extends StatelessWidget {
  final String bookingId;
  const AudioPackList({super.key, required this.bookingId});

  @override
  Widget build(BuildContext context) {
    return FutureBuilder<List<AudioPack>>(
      future: AudioPacks.forBooking(bookingId),
      builder: (_, s) {
        final packs = s.data ?? const <AudioPack>[];
        if (packs.isEmpty) return const SizedBox.shrink();
        return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const SizedBox(height: 16),
          const Text('Audio guide (works offline)', style: TextStyle(fontWeight: FontWeight.w600)),
          ...packs.map((p) => _PackPlayer(pack: p)),
        ]);
      },
    );
  }
}

class _PackPlayer extends StatefulWidget {
  final AudioPack pack;
  const _PackPlayer({required this.pack});
  @override
  State<_PackPlayer> createState() => _PackPlayerState();
}

class _PackPlayerState extends State<_PackPlayer> {
  final player = AudioPlayer();
  int? current;

  @override
  void dispose() {
    player.dispose();
    super.dispose();
  }

  Future<void> _play(int i) async {
    if (current == i) {
      player.playing ? await player.pause() : await player.play();
      setState(() {});
      return;
    }
    setState(() => current = i);
    await player.setFilePath(widget.pack.pathOf(widget.pack.tracks[i]));
    await player.play();
  }

  String _dur(int? s) => s == null ? '' : '${s ~/ 60}:${(s % 60).toString().padLeft(2, '0')}';

  @override
  Widget build(BuildContext context) {
    final p = widget.pack;
    return Card(
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        ListTile(
          leading: const Icon(Icons.headphones, color: mizaniGreen),
          title: Text(p.title),
          subtitle: p.narrator == null ? null : Text('Narrated by ${p.narrator}'),
        ),
        StreamBuilder<PlayerState>(
          stream: player.playerStateStream,
          builder: (_, s) {
            final playing = s.data?.playing ?? false;
            if (s.data?.processingState == ProcessingState.completed && current != null && current! + 1 < p.tracks.length) {
              WidgetsBinding.instance.addPostFrameCallback((_) => _play(current! + 1));
            }
            return Column(children: [
              for (var i = 0; i < p.tracks.length; i++)
                ListTile(
                  dense: true,
                  leading: Icon(current == i && playing ? Icons.pause_circle : Icons.play_circle, color: mizaniGreen),
                  title: Text(p.tracks[i].title),
                  trailing: Text(_dur(p.tracks[i].durationS)),
                  onTap: () => _play(i),
                ),
            ]);
          },
        ),
        if (current != null)
          StreamBuilder<Duration>(
            stream: player.positionStream,
            builder: (_, s) {
              final pos = s.data ?? Duration.zero;
              final total = player.duration ?? Duration.zero;
              return Slider(
                value: total.inMilliseconds == 0 ? 0 : (pos.inMilliseconds / total.inMilliseconds).clamp(0.0, 1.0),
                onChanged: total.inMilliseconds == 0 ? null : (v) => player.seek(total * v),
              );
            },
          ),
      ]),
    );
  }
}

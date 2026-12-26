import 'dart:async';

import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:share_plus/share_plus.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../config.dart';
import '../models.dart';
import '../services/api.dart';
import '../services/wallet.dart';
import '../theme.dart';
import 'profile_screen.dart';

class CheckoutScreen extends StatefulWidget {
  final Pass pass;
  final String venueName;
  final String tier;
  final double? fx;
  final String? dropId;
  final DateTime? fixedDate;
  const CheckoutScreen({super.key, required this.pass, required this.venueName, required this.tier, this.fx, this.dropId, this.fixedDate});
  @override
  State<CheckoutScreen> createState() => _CheckoutScreenState();
}

enum PayMode { now, split }

class _CheckoutScreenState extends State<CheckoutScreen> {
  late DateTime date = widget.fixedDate ?? DateTime.now().add(const Duration(days: 1));
  late int guests = widget.pass.minGuests;
  PayMode mode = PayMode.now;
  final phone = TextEditingController();
  final name = TextEditingController();
  final friends = <TextEditingController>[TextEditingController()];
  bool busy = false;
  String? status;
  Timer? _poll;

  @override
  void dispose() {
    _poll?.cancel();
    super.dispose();
  }

  Future<void> _submit() async {
    if (Supabase.instance.client.auth.currentUser == null) {
      await Navigator.push(context, MaterialPageRoute(builder: (_) => const ProfileScreen()));
      if (Supabase.instance.client.auth.currentUser == null) return;
    }
    setState(() {
      busy = true;
      status = 'Holding your spot…';
    });
    try {
      final split = mode == PayMode.split;
      final b = await Api.createBooking(
        passId: widget.pass.id,
        date: date,
        guests: guests,
        tier: widget.tier,
        mode: split ? 'split' : 'solo',
        dropId: widget.dropId,
        holderName: name.text.trim().isEmpty ? null : name.text.trim(),
      );

      if (split) {
        final phones = [phone.text.trim(), ...friends.map((c) => c.text.trim()).where((t) => t.isNotEmpty)];
        final n = phones.length;
        final base = b.totalKes ~/ n;
        final shares = [
          for (var i = 0; i < n; i++)
            {'phone': phones[i], 'name': i == 0 ? 'Me' : 'Friend ${i + 1}', 'share_kes': i == 0 ? base + (b.totalKes - base * n) : base}
        ];
        final code = await Api.openSplit(b.id, shares);
        final link = '${Config.webBaseUrl}/split/$code';
        setState(() => status = 'Split started. Share the link: everyone pays their part by M-Pesa within 6 hours.');
        await SharePlus.instance.share(ShareParams(text: 'Join our ${widget.venueName} trip on Mizani. Pay your share by M-Pesa: $link'));
        return;
      }

      setState(() => status = 'Check your phone and enter your M-Pesa PIN…');
      final r = await Api.stkPush(bookingId: b.id, phone: phone.text);
      final paymentId = r['payment_id'] as String?;
      if (paymentId == null) throw Exception(r['error'] ?? 'stk_failed');
      _watch(paymentId, b.id);
    } on PostgrestException catch (e) {
      setState(() {
        busy = false;
        status = _friendly(e.message);
      });
    } catch (e) {
      setState(() {
        busy = false;
        status = _friendly(e.toString());
      });
    }
  }

  void _watch(String paymentId, String bookingId) {
    var ticks = 0;
    _poll = Timer.periodic(const Duration(seconds: 3), (t) async {
      ticks++;
      final s = await Api.paymentStatus(paymentId);
      if (s == 'success') {
        t.cancel();
        setState(() => status = 'Paid! Saving your offline pass…');
        await Wallet.sync();
        if (!mounted) return;
        setState(() {
          busy = false;
          status = 'You\'re booked. Your pass is in Wallet and works offline.';
        });
      } else if (['failed', 'cancelled', 'timeout'].contains(s) || ticks > 40) {
        t.cancel();
        setState(() {
          busy = false;
          status = s == 'cancelled' ? 'Payment cancelled on your phone.' : 'Payment didn\'t go through. Try again.';
        });
      }
    });
  }

  String _friendly(String m) {
    if (m.contains('sold_out')) return 'Sold out for that date.';
    if (m.contains('invalid_phone')) return 'Enter a Safaricom number like 0712 345 678.';
    if (m.contains('no_inventory_for_date')) return 'Not available on that date.';
    if (m.contains('not_group_eligible')) return 'This pass can\'t be split.';
    if (m.contains('bad_guest_count')) return 'Check the number of guests.';
    return 'Something went wrong. Please try again.';
  }

  @override
  Widget build(BuildContext context) {
    final p = widget.pass;
    final baseKes = widget.tier == 'resident'
        ? p.priceResidentKes
        : (widget.fx == null || p.priceNonresUsd == null ? 0 : (p.priceNonresUsd! * widget.fx!).round());
    final splitFee = mode == PayMode.split ? baseKes * 5 ~/ 100 : 0;

    return Scaffold(
      appBar: AppBar(title: const Text('Checkout')),
      body: ListView(padding: const EdgeInsets.all(16), children: [
        Text('${widget.venueName} · ${p.title}', style: Theme.of(context).textTheme.titleMedium),
        const SizedBox(height: 16),
        ListTile(
          contentPadding: EdgeInsets.zero,
          leading: const Icon(Icons.event),
          title: Text(DateFormat('EEE d MMM yyyy').format(date)),
          trailing: widget.fixedDate == null ? const Icon(Icons.edit_calendar) : null,
          onTap: widget.fixedDate != null
              ? null
              : () async {
                  final d = await showDatePicker(context: context, firstDate: DateTime.now(), lastDate: DateTime.now().add(const Duration(days: 180)), initialDate: date);
                  if (d != null) setState(() => date = d);
                },
        ),
        Row(children: [
          const Icon(Icons.group),
          const SizedBox(width: 16),
          const Expanded(child: Text('Guests')),
          IconButton(onPressed: guests > p.minGuests ? () => setState(() => guests--) : null, icon: const Icon(Icons.remove_circle_outline)),
          Text('$guests', style: const TextStyle(fontSize: 18)),
          IconButton(onPressed: guests < p.maxGuests ? () => setState(() => guests++) : null, icon: const Icon(Icons.add_circle_outline)),
        ]),
        const SizedBox(height: 8),
        TextField(controller: name, decoration: const InputDecoration(labelText: 'Name on the pass')),
        const SizedBox(height: 8),
        TextField(controller: phone, keyboardType: TextInputType.phone, decoration: const InputDecoration(labelText: 'Your M-Pesa number', hintText: '0712 345 678')),
        const SizedBox(height: 16),
        if (p.groupEligible)
          SegmentedButton<PayMode>(
            segments: const [ButtonSegment(value: PayMode.now, label: Text('Pay now')), ButtonSegment(value: PayMode.split, label: Text('Split with friends'))],
            selected: {mode},
            onSelectionChanged: (s) => setState(() => mode = s.first),
          ),
        if (mode == PayMode.split) ...[
          const SizedBox(height: 12),
          const Text('Friends\' M-Pesa numbers (each pays an equal share + 5% fee):'),
          ...friends.asMap().entries.map((e) => Padding(
                padding: const EdgeInsets.only(top: 8),
                child: TextField(controller: e.value, keyboardType: TextInputType.phone, decoration: InputDecoration(labelText: 'Friend ${e.key + 2}')),
              )),
          TextButton.icon(onPressed: () => setState(() => friends.add(TextEditingController())), icon: const Icon(Icons.person_add), label: const Text('Add friend')),
        ],
        const Divider(height: 32),
        _row('Pass', kes(baseKes)),
        if (splitFee > 0) _row('Split-pay fee (5%)', kes(splitFee)),
        _row('Total', kes(baseKes + splitFee), bold: true),
        const SizedBox(height: 16),
        if (status != null) Padding(padding: const EdgeInsets.only(bottom: 12), child: Text(status!, textAlign: TextAlign.center)),
        FilledButton(
          onPressed: busy ? null : _submit,
          child: busy ? const SizedBox(height: 22, width: 22, child: CircularProgressIndicator(strokeWidth: 2)) : Text(mode == PayMode.split ? 'Start split' : 'Pay with M-Pesa'),
        ),
      ]),
    );
  }

  Widget _row(String k, String v, {bool bold = false}) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 2),
        child: Row(children: [
          Expanded(child: Text(k, style: TextStyle(fontWeight: bold ? FontWeight.w700 : null))),
          Text(v, style: TextStyle(fontWeight: bold ? FontWeight.w700 : null)),
        ]),
      );
}

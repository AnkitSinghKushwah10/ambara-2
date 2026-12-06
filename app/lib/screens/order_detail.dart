import 'package:material_ui/material_ui.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:intl/intl.dart';
import 'package:url_launcher/url_launcher.dart';
import '../api.dart';
import '../i18n.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets/ui.dart';

const _steps = [('placed', 'Placed'), ('confirmed', 'Confirmed'), ('packed', 'Packed'), ('shipped', 'Shipped'), ('out_for_delivery', 'Out for delivery'), ('delivered', 'Delivered')];

class OrderDetailScreen extends StatefulWidget {
  final int id;
  const OrderDetailScreen({super.key, required this.id});
  @override
  State<OrderDetailScreen> createState() => _OrderDetailScreenState();
}

class _OrderDetailScreenState extends State<OrderDetailScreen> {
  Map<String, dynamic>? o;
  String? error;
  bool busy = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final r = await Scope.read(context).api.call('/orders/${widget.id}');
      setState(() => o = Map<String, dynamic>.from(r));
    } on ApiError catch (e) {
      setState(() => error = e.message);
    }
  }

  Future<void> _cancel() async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        backgroundColor: A.deep,
        title: Text(tr('Cancel this order?'), style: A.display(26)),
        content: Text(tr('{number} will be cancelled and the pieces go back on the shelf.', {'number': o!['number']}), style: A.body(14, color: A.mut)),
        actions: [
          TextButton(onPressed: () => Navigator.pop(c, false), child: Text(tr('Keep it'), style: A.body(14, color: A.ink))),
          TextButton(onPressed: () => Navigator.pop(c, true), child: Text(tr('Cancel order'), style: A.body(14, color: A.rani))),
        ],
      ),
    );
    if (ok != true || !mounted) return;
    setState(() => busy = true);
    try {
      final r = await Scope.read(context).api.call('/orders/${widget.id}/cancel', method: 'POST');
      setState(() => o = Map<String, dynamic>.from(r));
      if (mounted) toast(context, tr('Order cancelled'));
    } on ApiError catch (e) {
      if (mounted) toast(context, e.message, error: true);
    }
    if (mounted) setState(() => busy = false);
  }

  String _when(String? iso, [String f = 'd MMM, h:mm a']) => iso == null ? '' : DateFormat(f).format(DateTime.parse(iso).toLocal());

  @override
  Widget build(BuildContext context) {
    final s = Scope.of(context);
    final order = this.o;
    if (order == null) {
      return Scaffold(
        appBar: AppBar(),
        body: error != null ? Empty(icon: Icons.error_outline, title: tr('Could not open'), text: error!) : const Center(child: CircularProgressIndicator()),
      );
    }
    final o = order;
    final cur = orderCurrency(s, o);
    final status = o['status'] as String;
    final events = (o['events'] as List).cast<Map>();
    final reached = _steps.indexWhere((x) => x.$1 == status);
    final stopped = status == 'cancelled' || status == 'returned';
    final canCancel = const ['awaiting_payment', 'placed', 'confirmed'].contains(status);
    Map? at(String st) => events.where((e) => e['status'] == st).lastOrNull;

    return Scaffold(
      appBar: AppBar(title: Text(o['number'], style: A.display(24))),
      body: RefreshIndicator(
        onRefresh: _load,
        color: A.zari,
        child: ListView(padding: const EdgeInsets.fromLTRB(20, 8, 20, 120), children: [
          Row(children: [
            Expanded(child: Text(tr('Placed {date}', {'date': _when(o['createdAt'], 'd MMM y')}), style: A.body(14, color: A.mut))),
            StatusPill(status),
          ]),
          const SizedBox(height: 18),
          // Tracking: gold thread runs down to the latest step.
          Panel(
            padding: const EdgeInsets.fromLTRB(18, 20, 18, 8),
            child: stopped
                ? Row(children: [
                    const Icon(Icons.block, color: A.rani),
                    const SizedBox(width: 12),
                    Expanded(child: Text(at(status) != null ? tr('This order was {status} on {date}.', {'status': statusText(status).toLowerCase(), 'date': _when(at(status)!['at'])}) : tr('This order was {status}.', {'status': statusText(status).toLowerCase()}), style: A.body(15))),
                  ])
                : Column(children: [
                    for (var i = 0; i < _steps.length; i++)
                      _StepRow(
                        label: tr(_steps[i].$2),
                        time: _when(at(_steps[i].$1)?['at']),
                        done: i <= reached,
                        current: i == reached,
                        last: i == _steps.length - 1,
                        lineDone: i < reached,
                        index: i,
                      ),
                  ]),
          ),
          if (status == 'awaiting_payment')
            Padding(
              padding: const EdgeInsets.only(top: 12),
              child: Text(tr('We are waiting for the online payment. If it did not go through, you can cancel this order and place it again.'), style: A.body(13.5, color: A.zariLight)),
            ),
          if (o['trackingNumber'] != null && '${o['trackingNumber']}'.isNotEmpty) ...[
            const SizedBox(height: 14),
            Panel(
              child: Row(children: [
                const Icon(Icons.local_shipping_outlined, color: A.zari),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(o['courier'] ?? tr('Courier'), style: A.body(15, weight: FontWeight.w500)),
                    Text(tr('Tracking {number}', {'number': o['trackingNumber']}), style: A.body(13, color: A.mut)),
                  ]),
                ),
                if ((o['trackingUrl'] ?? '').toString().startsWith('http'))
                  TextButton(onPressed: () => launchUrl(Uri.parse(o['trackingUrl']), mode: LaunchMode.externalApplication), child: Text(tr('Track'), style: A.body(14, color: A.zari))),
              ]),
            ),
          ],
          const SizedBox(height: 24),
          Eyebrow(tr('Pieces')),
          const SizedBox(height: 12),
          for (final (i, it) in (o['items'] as List).indexed)
            Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: Row(children: [
                ClipRRect(borderRadius: BorderRadius.circular(2), child: SizedBox(width: 64, height: 80, child: Photo(it['image'], w: 128))),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(it['name'], style: A.display(19, height: 1.15)),
                    Text(tr('Size {size} · Qty {qty}', {'size': it['size'], 'qty': it['qty']}), style: A.body(13, color: A.mut)),
                  ]),
                ),
                Text(s.money((it['price'] as num) * (it['qty'] as num), cur), style: A.body(14)),
              ]).reveal(i: i),
            ),
          const Divider(height: 28),
          Row(children: [
            Text(tr('Total'), style: A.display(22)),
            const Spacer(),
            Text(s.money(o['total'], cur), style: A.display(24, color: A.zariLight)),
          ]),
          if (cur.code != 'INR') Align(alignment: Alignment.centerRight, child: Text(tr('Charged {amount}', {'amount': s.money(o['total'], Currency.inr)}), style: A.body(12, color: A.mut))),
          const SizedBox(height: 22),
          _Info(tr('Payment'), '${o['paymentMethod'] == 'cod' ? tr('Cash on delivery') : tr('Paid online')} · ${o['paymentStatus'] == 'paid' ? tr('Paid') : tr('Not paid yet')}'),
          _Info(tr('Delivery to'), _addr(o['shipping'])),
          if (o['billing'] != null && _addr(o['billing']) != _addr(o['shipping'])) _Info(tr('Billing'), _addr(o['billing'])),
          if (events.isNotEmpty) ...[
            const SizedBox(height: 10),
            Eyebrow(tr('History')),
            const SizedBox(height: 10),
            for (final e in events.reversed)
              Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Container(margin: const EdgeInsets.only(top: 7), width: 6, height: 6, decoration: BoxDecoration(color: statusColor(e['status']), shape: BoxShape.circle)),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Text.rich(TextSpan(children: [
                      TextSpan(text: statusText(e['status']), style: A.body(14, weight: FontWeight.w500)),
                      if ((e['note'] ?? '').toString().isNotEmpty) TextSpan(text: '  ${e['note']}', style: A.body(13.5, color: A.mut)),
                    ])),
                  ),
                  Text(_when(e['at']), style: A.body(12, color: A.mut)),
                ]),
              ),
          ],
          if (canCancel) ...[
            const SizedBox(height: 20),
            Btn(tr('Cancel order'), style: BtnStyle.line, busy: busy, onTap: _cancel),
          ],
        ]),
      ),
    );
  }

  String _addr(dynamic a) {
    if (a is! Map) return '';
    return [a['name'], a['line1'], a['line2'], a['city'], a['state'], a['pin'], a['country'], a['phone']].where((x) => x != null && '$x'.isNotEmpty).join(', ');
  }
}

class _Info extends StatelessWidget {
  final String k, v;
  const _Info(this.k, this.v);
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(bottom: 16),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(k.toUpperCase(), style: A.eyebrow(color: A.mut)),
          const SizedBox(height: 4),
          Text(v, style: A.body(14.5, height: 1.5)),
        ]),
      );
}

class _StepRow extends StatelessWidget {
  final String label, time;
  final bool done, current, last, lineDone;
  final int index;
  const _StepRow({required this.label, required this.time, required this.done, required this.current, required this.last, required this.lineDone, required this.index});
  @override
  Widget build(BuildContext context) {
    final delay = (index * 220).ms;
    Widget dot = Container(
      width: 22,
      height: 22,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        color: done ? A.zari : A.surface,
        border: Border.all(color: done ? A.zari : A.line, width: 1.5),
      ),
      child: done ? const Icon(Icons.check, size: 14, color: A.deep) : null,
    );
    if (done) dot = dot.animate(delay: delay).scale(begin: const Offset(.3, .3), duration: 500.ms, curve: Curves.easeOutBack);
    if (current) {
      dot = Stack(alignment: Alignment.center, children: [
        Container(width: 22, height: 22, decoration: BoxDecoration(shape: BoxShape.circle, border: Border.all(color: A.zari)))
            .animate(onPlay: (c) => c.repeat())
            .scale(begin: const Offset(1, 1), end: const Offset(2, 2), duration: 1600.ms)
            .fadeOut(duration: 1600.ms),
        dot,
      ]);
    }
    return IntrinsicHeight(
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        SizedBox(
          width: 22,
          child: Column(children: [
            dot,
            if (!last)
              Expanded(
                child: Container(
                  width: 2,
                  margin: const EdgeInsets.symmetric(vertical: 2),
                  color: A.line,
                  alignment: Alignment.topCenter,
                  child: lineDone
                      ? Container(width: 2, color: A.zari).animate(delay: delay + 200.ms).scaleY(begin: 0, end: 1, alignment: Alignment.topCenter, duration: 400.ms)
                      : null,
                ),
              ),
          ]),
        ),
        const SizedBox(width: 14),
        Expanded(
          child: Padding(
            padding: const EdgeInsets.only(bottom: 22),
            child: Row(children: [
              Expanded(child: Text(label, style: A.body(15, color: done ? A.ink : A.mut, weight: current ? FontWeight.w600 : FontWeight.w400))),
              Text(time, style: A.body(12, color: A.mut)),
            ]),
          ),
        ),
      ]),
    );
  }
}

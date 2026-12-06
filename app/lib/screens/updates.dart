import 'package:material_ui/material_ui.dart';
import 'package:intl/intl.dart';
import '../i18n.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets/ui.dart';
import 'booking.dart';
import 'order_detail.dart';

/// Order updates: where each order is now, with new changes marked.
class UpdatesScreen extends StatefulWidget {
  const UpdatesScreen({super.key});
  @override
  State<UpdatesScreen> createState() => _UpdatesScreenState();
}

class _UpdatesScreenState extends State<UpdatesScreen> {
  late final AppState _s = Scope.read(context);
  late Set<int> _fresh = {..._s.unseen};
  late Set<int> _freshAppts = {..._s.unseenAppts};
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    await _s.refreshOrders();
    if (!mounted) return;
    setState(() {
      _fresh = {..._fresh, ..._s.unseen};
      _freshAppts = {..._freshAppts, ..._s.unseenAppts};
      _loading = false;
    });
    _s.markOrdersSeen();
    _s.markNotesRead();
  }

  static String message(String status) => switch (status) {
        'placed' => tr('We have your order and are getting it ready.'),
        'awaiting_payment' => tr('Waiting for your payment to come through.'),
        'confirmed' => tr('Confirmed. Your piece is being prepared at the atelier.'),
        'packed' => tr('Packed in its signature box.'),
        'shipped' => tr('On its way to you.'),
        'out_for_delivery' => tr('Out for delivery today.'),
        'delivered' => tr('Delivered. We hope you love it.'),
        'cancelled' => tr('This order was cancelled.'),
        'returned' => tr('Your return has been received.'),
        _ => tr('Status changed to {s}.', {'s': statusText(status)}),
      };

  static IconData icon(String status) => switch (status) {
        'delivered' => Icons.check_circle_outline,
        'shipped' || 'out_for_delivery' => Icons.local_shipping_outlined,
        'cancelled' || 'returned' => Icons.undo,
        'awaiting_payment' => Icons.hourglass_empty,
        'packed' => Icons.inventory_2_outlined,
        _ => Icons.auto_awesome_outlined,
      };

  @override
  Widget build(BuildContext context) {
    final s = Scope.of(context);
    final orders = s.orders;
    final appts = [
      ...s.upcoming,
      ...s.appointments.where((a) => _freshAppts.contains(a['id']) && !s.upcoming.contains(a)),
    ];
    final head = appts.isEmpty ? 0 : 1;
    return Scaffold(
      appBar: AppBar(title: Text(tr('Order updates'), style: A.display(24))),
      body: _loading && orders.isEmpty && appts.isEmpty
          ? const Center(child: CircularProgressIndicator())
          : orders.isEmpty && appts.isEmpty
              ? Empty(icon: Icons.notifications_none, title: tr('No updates yet'), text: tr('When you place an order, every step from the loom to your door shows up here.'))
              : RefreshIndicator(
                  onRefresh: _load,
                  color: A.zari,
                  child: ListView.separated(
                    padding: const EdgeInsets.fromLTRB(20, 8, 20, 120),
                    itemCount: orders.length + head,
                    separatorBuilder: (_, _) => const Divider(color: A.line, height: 1),
                    itemBuilder: (context, i) {
                      if (head == 1 && i == 0) {
                        return Padding(
                          padding: const EdgeInsets.only(bottom: 8),
                          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                            Eyebrow(tr('Appointments')),
                            const SizedBox(height: 10),
                            for (final a in appts) ...[
                              if (_freshAppts.contains(a['id']))
                                Padding(
                                  padding: const EdgeInsets.only(bottom: 6),
                                  child: Container(
                                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                                    decoration: BoxDecoration(color: A.rani, borderRadius: BorderRadius.circular(10)),
                                    child: Text(tr('New'), style: A.body(11, color: Colors.white, weight: FontWeight.w600)),
                                  ),
                                ),
                              AppointmentCard(a),
                            ],
                            if (orders.isNotEmpty) ...[const SizedBox(height: 10), Eyebrow(tr('Orders'))],
                          ]),
                        ).reveal();
                      }
                      i -= head;
                      final o = orders[i];
                      final status = '${o['status']}';
                      final isNew = _fresh.contains(o['id']);
                      final first = (o['items'] as List).firstOrNull;
                      return Semantics(
                        label: '${o['number']}, ${statusText(status)}${isNew ? ', ${tr('New')}' : ''}',
                        button: true,
                        child: InkWell(
                          onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => OrderDetailScreen(id: o['id']))),
                          child: Padding(
                            padding: const EdgeInsets.symmetric(vertical: 16),
                            child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                              Stack(clipBehavior: Clip.none, children: [
                                ClipRRect(
                                  borderRadius: BorderRadius.circular(2),
                                  child: SizedBox(width: 52, height: 64, child: Photo(first?['image'], w: 128)),
                                ),
                                Positioned(
                                  right: -8,
                                  bottom: -8,
                                  child: Container(
                                    width: 28,
                                    height: 28,
                                    decoration: BoxDecoration(shape: BoxShape.circle, color: A.deep, border: Border.all(color: statusColor(status))),
                                    child: Icon(icon(status), size: 15, color: statusColor(status)),
                                  ),
                                ),
                              ]),
                              const SizedBox(width: 20),
                              Expanded(
                                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                                  Row(children: [
                                    Expanded(child: Text(o['number'], style: A.display(20))),
                                    if (isNew)
                                      Container(
                                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                                        decoration: BoxDecoration(color: A.rani, borderRadius: BorderRadius.circular(10)),
                                        child: Text(tr('New'), style: A.body(11, color: Colors.white, weight: FontWeight.w600)),
                                      ),
                                  ]),
                                  const SizedBox(height: 4),
                                  Text(message(status), style: A.body(14.5, height: 1.45)),
                                  const SizedBox(height: 6),
                                  Row(children: [
                                    StatusPill(status),
                                    const SizedBox(width: 10),
                                    Text(DateFormat('d MMM y').format(DateTime.parse(o['createdAt']).toLocal()), style: A.body(12, color: A.mut)),
                                  ]),
                                ]),
                              ),
                            ]),
                          ),
                        ),
                      ).reveal(i: i);
                    },
                  ),
                ),
    );
  }
}

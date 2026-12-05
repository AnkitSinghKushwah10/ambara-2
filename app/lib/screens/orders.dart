import 'package:material_ui/material_ui.dart';
import 'package:intl/intl.dart';
import '../api.dart';
import '../i18n.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets/ui.dart';
import 'order_detail.dart';

class OrdersScreen extends StatefulWidget {
  const OrdersScreen({super.key});
  @override
  State<OrdersScreen> createState() => _OrdersScreenState();
}

class _OrdersScreenState extends State<OrdersScreen> {
  List? orders;
  String? error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final r = await Scope.read(context).api.call('/orders');
      setState(() {
        orders = r;
        error = null;
      });
    } on ApiError catch (e) {
      setState(() => error = e.message);
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = Scope.of(context);
    return Scaffold(
      appBar: AppBar(title: Text(tr('My orders'), style: A.display(24))),
      body: error != null
          ? Empty(icon: Icons.cloud_off_outlined, title: tr('Could not load'), text: error!, action: Btn(tr('Try again'), expand: false, onTap: _load))
          : orders == null
              ? const Center(child: CircularProgressIndicator())
              : orders!.isEmpty
                  ? Empty(icon: Icons.receipt_long_outlined, title: tr('No orders yet'), text: tr('When you place an order, you can follow it here from the loom to your door.'))
                  : RefreshIndicator(
                      onRefresh: _load,
                      color: A.zari,
                      child: ListView.separated(
                        padding: const EdgeInsets.fromLTRB(20, 8, 20, 120),
                        itemCount: orders!.length,
                        separatorBuilder: (_, _) => const SizedBox(height: 14),
                        itemBuilder: (context, i) {
                          final o = orders![i];
                          final items = o['items'] as List;
                          final cur = orderCurrency(s, o);
                          return Pressable(
                            onTap: () async {
                              await Navigator.of(context).push(MaterialPageRoute(builder: (_) => OrderDetailScreen(id: o['id'])));
                              _load();
                            },
                            child: Panel(
                              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                                Row(children: [
                                  Expanded(
                                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                                      Text(o['number'], style: A.display(22)),
                                      Text(DateFormat('d MMM y').format(DateTime.parse(o['createdAt']).toLocal()), style: A.body(12.5, color: A.mut)),
                                    ]),
                                  ),
                                  StatusPill(o['status']),
                                ]),
                                const SizedBox(height: 14),
                                SizedBox(
                                  height: 70,
                                  child: Row(children: [
                                    for (final it in items.take(4))
                                      Padding(
                                        padding: const EdgeInsets.only(right: 8),
                                        child: ClipRRect(borderRadius: BorderRadius.circular(2), child: SizedBox(width: 56, height: 70, child: Photo(it['image'], w: 128))),
                                      ),
                                    if (items.length > 4) Text('+${items.length - 4}', style: A.body(14, color: A.mut)),
                                    const Spacer(),
                                    Column(mainAxisAlignment: MainAxisAlignment.end, crossAxisAlignment: CrossAxisAlignment.end, children: [
                                      Text(_count(items) == 1 ? tr('1 item') : tr('{n} items', {'n': _count(items)}), style: A.body(12.5, color: A.mut)),
                                      Text(s.money(o['total'], cur), style: A.body(16, weight: FontWeight.w500)),
                                    ]),
                                  ]),
                                ),
                              ]),
                            ),
                          ).reveal(i: i);
                        },
                      ),
                    ),
    );
  }
}

int _count(List items) => items.fold<int>(0, (a, x) => a + (x['qty'] as int));

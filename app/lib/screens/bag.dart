import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:flutter_animate/flutter_animate.dart';
import '../api.dart';
import '../i18n.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets/ui.dart';
import 'auth.dart';
import 'checkout.dart';
import 'shell.dart';

class BagScreen extends StatelessWidget {
  const BagScreen({super.key});

  Future<void> _checkout(BuildContext context) async {
    final s = Scope.read(context);
    final nav = Navigator.of(context, rootNavigator: true);
    if (!s.signedIn) {
      final ok = await nav.push<bool>(MaterialPageRoute(fullscreenDialog: true, builder: (_) => AuthScreen(reason: tr('Sign in to place your order. Your bag stays with you.'))));
      if (ok != true) return;
    }
    nav.push(MaterialPageRoute(builder: (_) => const CheckoutScreen()));
  }

  @override
  Widget build(BuildContext context) {
    final s = Scope.of(context);
    return Scaffold(
      appBar: AppBar(title: Text(tr('Your bag'), style: A.display(26)), automaticallyImplyLeading: false),
      body: s.bag.isEmpty
          ? Empty(
              icon: Icons.shopping_bag_outlined,
              title: tr('Your bag is empty'),
              text: tr('Every piece is woven by hand. Find the one that is yours.'),
              action: Btn(tr('Explore the collection'), expand: false, onTap: () => Shell.of(context)?.goShop()),
            )
          : Column(children: [
              Expanded(
                child: ListView.separated(
                  padding: const EdgeInsets.fromLTRB(20, 8, 20, 20),
                  itemCount: s.bag.length,
                  separatorBuilder: (_, _) => const Divider(height: 28),
                  itemBuilder: (context, i) {
                    final l = s.bag[i];
                    final p = s.product(l.id);
                    if (p == null) return const SizedBox.shrink();
                    return Dismissible(
                      key: ValueKey('${l.id}|${l.size}'),
                      direction: DismissDirection.endToStart,
                      background: Container(
                        alignment: Alignment.centerRight,
                        padding: const EdgeInsets.only(right: 24),
                        color: A.rani.withValues(alpha: .18),
                        child: const Icon(Icons.delete_outline, color: A.rani),
                      ),
                      onDismissed: (_) {
                        HapticFeedback.mediumImpact();
                        s.setQty(l, 0);
                        ScaffoldMessenger.of(context)
                          ..hideCurrentSnackBar()
                          ..showSnackBar(SnackBar(
                            content: Text(tr('{name} removed', {'name': p.name})),
                            action: SnackBarAction(label: tr('UNDO'), textColor: A.zari, onPressed: () => s.addToBag(l.id, l.size, l.qty)),
                          ));
                      },
                      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        GestureDetector(
                          onTap: () => openProduct(context, p, hero: 'bag-${p.id}-${l.size}'),
                          child: ClipRRect(borderRadius: BorderRadius.circular(3), child: SizedBox(width: 92, height: 115, child: Hero(tag: 'bag-${p.id}-${l.size}', child: Photo(p.image, w: 256)))),
                        ),
                        const SizedBox(width: 14),
                        Expanded(
                          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                            Text(p.isPair ? tr('Pair') : p.townShort, style: A.body(12, color: A.zari)),
                            Text(p.name, style: A.display(20, height: 1.15), maxLines: 2),
                            const SizedBox(height: 4),
                            Text(tr('Size {size}', {'size': l.size}), style: A.body(13, color: A.mut)),
                            const SizedBox(height: 10),
                            Row(children: [
                              _Qty(qty: l.qty, onChange: (q) => s.setQty(l, q)),
                              const Spacer(),
                              Text(s.money(p.price * l.qty), style: A.body(15, weight: FontWeight.w500)),
                            ]),
                          ]),
                        ),
                      ]),
                    ).reveal(i: i);
                  },
                ),
              ),
              Container(
                padding: const EdgeInsets.fromLTRB(20, 18, 20, 110),
                decoration: const BoxDecoration(color: A.deep, border: Border(top: BorderSide(color: A.line))),
                child: Column(children: [
                  _row(tr('Subtotal'), s.money(s.bagTotal)),
                  const SizedBox(height: 6),
                  _row(tr('Shipping'), tr('Free, insured'), mut: true),
                  const Divider(height: 24),
                  Row(children: [
                    Text(tr('Total'), style: A.display(24)),
                    const Spacer(),
                    AnimatedSwitcher(
                      duration: 300.ms,
                      transitionBuilder: (c, a) => FadeTransition(opacity: a, child: SlideTransition(position: Tween(begin: const Offset(0, .4), end: Offset.zero).animate(a), child: c)),
                      child: Text(s.money(s.bagTotal), key: ValueKey(s.bagTotal), style: A.display(26, color: A.zariLight)),
                    ),
                  ]),
                  if (s.currency.code != 'INR') Align(alignment: Alignment.centerRight, child: Text(tr('Charged as {amount}', {'amount': s.money(s.bagTotal, Currency.inr)}), style: A.body(12, color: A.mut))),
                  const SizedBox(height: 16),
                  Btn(tr('Checkout'), icon: Icons.lock_outline, onTap: () => _checkout(context)),
                ]),
              ),
            ]),
    );
  }

  Widget _row(String a, String b, {bool mut = false}) => Row(children: [
        Text(a, style: A.body(14, color: A.mut)),
        const Spacer(),
        Text(b, style: A.body(14, color: mut ? A.ok : A.ink)),
      ]);
}

class _Qty extends StatelessWidget {
  final int qty;
  final ValueChanged<int> onChange;
  const _Qty({required this.qty, required this.onChange});
  @override
  Widget build(BuildContext context) => Container(
        height: 36,
        decoration: BoxDecoration(border: Border.all(color: A.line), borderRadius: BorderRadius.circular(18)),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          _b(Icons.remove, () => onChange(qty - 1)),
          SizedBox(
            width: 26,
            child: AnimatedSwitcher(
              duration: 200.ms,
              transitionBuilder: (c, a) => ScaleTransition(scale: a, child: c),
              child: Text('$qty', key: ValueKey(qty), textAlign: TextAlign.center, style: A.body(14, weight: FontWeight.w500)),
            ),
          ),
          _b(Icons.add, qty >= 20 ? null : () => onChange(qty + 1)),
        ]),
      );
  Widget _b(IconData i, VoidCallback? f) => InkWell(
        customBorder: const CircleBorder(),
        onTap: f == null
            ? null
            : () {
                HapticFeedback.selectionClick();
                f();
              },
        child: SizedBox(width: 34, height: 34, child: Icon(i, size: 16, color: f == null ? A.line : A.ink)),
      );
}

import 'package:material_ui/material_ui.dart';
import 'package:flutter_animate/flutter_animate.dart';
import '../api.dart';
import '../i18n.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets/address_form.dart';
import '../widgets/ui.dart';
import 'order_detail.dart';
import 'pay.dart';

class CheckoutScreen extends StatefulWidget {
  const CheckoutScreen({super.key});
  @override
  State<CheckoutScreen> createState() => _CheckoutScreenState();
}

class _CheckoutScreenState extends State<CheckoutScreen> {
  List<Address>? saved;
  int? pick; // chosen saved address id; null means a new one
  final _ship = GlobalKey<AddressFormState>();
  final _bill = GlobalKey<AddressFormState>();
  final _newShip = Address();
  final _newBill = Address();
  bool sameBilling = true, saveAddr = true, busy = false;
  late String method;
  String? error;

  @override
  void initState() {
    super.initState();
    final s = Scope.read(context);
    method = s.site?.payMethods.first ?? 'cod';
    _newShip.name = s.user?.name ?? '';
    _newShip.phone = s.user?.phone ?? '';
    s.api.call('/addresses').then((r) {
      if (!mounted) return;
      setState(() {
        saved = [for (final a in r) Address.fromJson(a)];
        if (saved!.isNotEmpty) pick = (saved!.firstWhere((a) => a.isDefault, orElse: () => saved!.first)).id;
      });
    }).catchError((_) {
      if (mounted) setState(() => saved = []);
    });
  }

  Future<void> _place() async {
    final s = Scope.read(context);
    setState(() => error = null);
    final ship = pick != null ? saved!.firstWhere((a) => a.id == pick) : _ship.currentState?.read();
    if (ship == null) return setState(() => error = tr('Please check the delivery address.'));
    Address? bill;
    if (!sameBilling) {
      bill = _bill.currentState?.read();
      if (bill == null) return setState(() => error = tr('Please check the billing address.'));
    }
    setState(() => busy = true);
    try {
      await s.pushBag(); // the server places the order from the saved bag
      var order = Map<String, dynamic>.from(await s.api.call('/orders', method: 'POST', body: {
        'shipping': ship.toJson(),
        'billingSameAsShipping': sameBilling,
        if (bill != null) 'billing': bill.toJson(),
        'paymentMethod': method,
        'currency': s.currency.code,
        'saveAddress': pick == null && saveAddr,
      }));
      if (order['razorpay'] != null) {
        if (!mounted) return;
        final paid = await Navigator.of(context).push<Map<String, dynamic>>(MaterialPageRoute(fullscreenDialog: true, builder: (_) => PayScreen(order: order, user: s.user!)));
        if (paid == null) {
          setState(() => error = tr('Payment was not completed. Order {number} is saved under your orders as awaiting payment.', {'number': order['number']}));
          return;
        }
        order = Map<String, dynamic>.from(await s.api.call('/orders/${order['id']}/verify-payment', method: 'POST', body: paid));
      }
      s.clearBag();
      if (!mounted) return;
      Navigator.of(context).pushReplacement(PageRouteBuilder(
        transitionDuration: 700.ms,
        pageBuilder: (_, _, _) => SuccessScreen(order: order),
        transitionsBuilder: (_, a, _, c) => FadeTransition(opacity: a, child: c),
      ));
    } on ApiError catch (e) {
      setState(() => error = e.message);
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = Scope.of(context);
    final site = s.site!;
    return Scaffold(
      appBar: AppBar(title: Text(tr('Checkout'), style: A.display(24))),
      body: saved == null
          ? const Center(child: CircularProgressIndicator())
          : ListView(padding: const EdgeInsets.fromLTRB(20, 8, 20, 40), children: [
              _Step(1, tr('Delivery address')),
              if (saved!.isNotEmpty) ...[
                for (final a in saved!) _AddrTile(a: a, on: pick == a.id, onTap: () => setState(() => pick = a.id)),
                _AddrTile(on: pick == null, onTap: () => setState(() => pick = null)),
              ],
              AnimatedSize(
                duration: 350.ms,
                curve: A.ease,
                child: pick == null
                    ? Padding(
                        padding: const EdgeInsets.only(top: 8),
                        child: Column(children: [
                          AddressForm(key: _ship, value: _newShip),
                          CheckboxListTile(
                            contentPadding: EdgeInsets.zero,
                            controlAffinity: ListTileControlAffinity.leading,
                            value: saveAddr,
                            onChanged: (v) => setState(() => saveAddr = v!),
                            title: Text(tr('Save this address for next time'), style: A.body(14)),
                          ),
                        ]),
                      )
                    : const SizedBox(width: double.infinity),
              ),
              const SizedBox(height: 18),
              _Step(2, tr('Billing address')),
              SwitchListTile(
                contentPadding: EdgeInsets.zero,
                value: sameBilling,
                activeThumbColor: A.zari,
                onChanged: (v) => setState(() => sameBilling = v),
                title: Text(tr('Same as delivery address'), style: A.body(15)),
              ),
              AnimatedSize(
                duration: 350.ms,
                curve: A.ease,
                child: sameBilling ? const SizedBox(width: double.infinity) : AddressForm(key: _bill, value: _newBill),
              ),
              const SizedBox(height: 18),
              _Step(3, tr('Payment')),
              for (final m in site.payMethods)
                _Choice(
                  on: method == m,
                  icon: m == 'cod' ? Icons.payments_outlined : Icons.credit_card,
                  title: m == 'cod' ? tr('Cash on delivery') : tr('Pay online'),
                  sub: m == 'cod' ? tr('Pay in cash or UPI when your trunk arrives.') : tr('UPI, cards, net banking and wallets via Razorpay.'),
                  onTap: () => setState(() => method = m),
                ),
              const SizedBox(height: 8),
              if (site.currencies.length > 1) ...[
                Text(tr('Show prices in'), style: A.body(13, color: A.mut)),
                const SizedBox(height: 8),
                Wrap(spacing: 8, runSpacing: 8, children: [
                  for (final c in site.currencies)
                    ChoiceChip(
                      label: Text(c.code),
                      selected: s.currency.code == c.code,
                      onSelected: (_) => s.setCurrency(c),
                      selectedColor: A.zari,
                      labelStyle: A.body(13, color: s.currency.code == c.code ? A.deep : A.ink),
                      backgroundColor: Colors.transparent,
                      side: BorderSide(color: A.zari.withValues(alpha: .4)),
                      showCheckmark: false,
                    ),
                ]),
              ],
              const SizedBox(height: 22),
              _Step(4, tr('Your order')),
              Panel(
                child: Column(children: [
                  for (final l in s.bag)
                    if (s.product(l.id) case final p?)
                      Padding(
                        padding: const EdgeInsets.only(bottom: 12),
                        child: Row(children: [
                          ClipRRect(borderRadius: BorderRadius.circular(2), child: SizedBox(width: 48, height: 60, child: Photo(p.image, w: 128))),
                          const SizedBox(width: 12),
                          Expanded(child: Text('${p.name}\n${l.size} × ${l.qty}', style: A.body(13.5, height: 1.4))),
                          Text(s.money(p.price * l.qty), style: A.body(14)),
                        ]),
                      ),
                  const Divider(),
                  Row(children: [
                    Text(tr('Total'), style: A.display(22)),
                    const Spacer(),
                    Text(s.money(s.bagTotal), style: A.display(24, color: A.zariLight)),
                  ]),
                  if (s.currency.code != 'INR')
                    Align(alignment: Alignment.centerRight, child: Text(tr('You will be charged {amount}', {'amount': s.money(s.bagTotal, Currency.inr)}), style: A.body(12, color: A.mut))),
                ]),
              ),
              AnimatedSize(
                duration: 300.ms,
                child: error == null
                    ? const SizedBox(width: double.infinity)
                    : Padding(
                        padding: const EdgeInsets.only(top: 16),
                        child: Text(error!, style: A.body(14, color: A.rani)).animate().shakeX(hz: 4, amount: 4),
                      ),
              ),
              const SizedBox(height: 20),
              Btn(method == 'cod' ? tr('Place order') : tr('Pay {amount}', {'amount': s.money(s.bagTotal, Currency.inr)}), icon: Icons.lock_outline, busy: busy, onTap: s.bag.isEmpty ? null : _place),
              const SizedBox(height: 10),
              Text(tr('Free insured shipping. Exchange within 7 days.'), style: A.body(12.5, color: A.mut), textAlign: TextAlign.center),
            ]),
    );
  }
}

class _Step extends StatelessWidget {
  final int n;
  final String title;
  const _Step(this.n, this.title);
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(bottom: 12, top: 6),
        child: Row(children: [
          Container(
            width: 28,
            height: 28,
            alignment: Alignment.center,
            decoration: BoxDecoration(shape: BoxShape.circle, border: Border.all(color: A.zari)),
            child: Text('$n', style: A.body(13, color: A.zari)),
          ),
          const SizedBox(width: 12),
          Text(title, style: A.display(24)),
        ]).reveal(),
      );
}

class _AddrTile extends StatelessWidget {
  final Address? a;
  final bool on;
  final VoidCallback onTap;
  const _AddrTile({this.a, required this.on, required this.onTap});
  @override
  Widget build(BuildContext context) => _Choice(
        on: on,
        icon: a == null ? Icons.add_location_alt_outlined : Icons.location_on_outlined,
        title: a == null ? tr('A new address') : '${a!.label.isNotEmpty ? '${a!.label} · ' : ''}${a!.name}',
        sub: a == null ? tr('Deliver somewhere else') : '${a!.oneLine}\n${a!.phone}',
        onTap: onTap,
      );
}

class _Choice extends StatelessWidget {
  final bool on;
  final IconData icon;
  final String title, sub;
  final VoidCallback onTap;
  const _Choice({required this.on, required this.icon, required this.title, required this.sub, required this.onTap});
  @override
  Widget build(BuildContext context) => GestureDetector(
        onTap: onTap,
        child: AnimatedContainer(
          duration: 250.ms,
          margin: const EdgeInsets.only(bottom: 10),
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: on ? A.zari.withValues(alpha: .08) : A.surface,
            border: Border.all(color: on ? A.zari : A.line),
            borderRadius: BorderRadius.circular(4),
          ),
          child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Icon(icon, color: on ? A.zari : A.mut),
            const SizedBox(width: 12),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(title, style: A.body(15, weight: FontWeight.w500)),
                const SizedBox(height: 2),
                Text(sub, style: A.body(13, color: A.mut, height: 1.4)),
              ]),
            ),
            AnimatedSwitcher(
              duration: 200.ms,
              child: Icon(on ? Icons.radio_button_checked : Icons.radio_button_off, key: ValueKey(on), color: on ? A.zari : A.mut, size: 22),
            ),
          ]),
        ),
      );
}

/// Shown after an order is placed: a gold seal draws itself in.
class SuccessScreen extends StatelessWidget {
  final Map<String, dynamic> order;
  const SuccessScreen({super.key, required this.order});
  @override
  Widget build(BuildContext context) {
    final s = Scope.of(context);
    final cur = orderCurrency(s, order);
    return Scaffold(
      body: Container(
        decoration: const BoxDecoration(gradient: A.heroGradient),
        child: SafeArea(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(children: [
              const Spacer(),
              Stack(alignment: Alignment.center, children: [
                const Mandala(size: 260, opacity: .3).animate().scale(begin: const Offset(.3, .3), duration: 1200.ms, curve: A.ease).fadeIn(),
                Container(
                  width: 96,
                  height: 96,
                  decoration: const BoxDecoration(shape: BoxShape.circle, color: A.zari),
                  child: const Icon(Icons.check, size: 52, color: A.deep),
                ).animate().scale(begin: Offset.zero, delay: 400.ms, duration: 700.ms, curve: Curves.elasticOut),
              ]),
              const SizedBox(height: 28),
              Text('Dhanyavaad', style: A.deva(20)).animate().fadeIn(delay: 700.ms),
              const SizedBox(height: 6),
              Text(tr('Your order is placed'), style: A.display(38), textAlign: TextAlign.center).animate().fadeIn(delay: 850.ms).moveY(begin: 16, end: 0),
              const SizedBox(height: 12),
              Text(
                '${tr('Order {number} · {total}', {'number': order['number'], 'total': s.money(order['total'], cur)})}\n'
                '${order['paymentMethod'] == 'cod' ? tr('Pay when your trunk arrives.') : tr('Paid online. Thank you.')} ${tr('We will email you as it moves.')}',
                style: A.body(15, color: const Color(0xFFDDD6C8)),
                textAlign: TextAlign.center,
              ).animate().fadeIn(delay: 1000.ms),
              const Spacer(),
              Btn(tr('Track this order'), onTap: () => Navigator.of(context).pushReplacement(MaterialPageRoute(builder: (_) => OrderDetailScreen(id: order['id'])))).animate().fadeIn(delay: 1200.ms),
              const SizedBox(height: 12),
              Btn(tr('Continue shopping'), style: BtnStyle.line, onTap: () => Navigator.of(context).popUntil((r) => r.isFirst)).animate().fadeIn(delay: 1300.ms),
            ]),
          ),
        ),
      ),
    );
  }
}

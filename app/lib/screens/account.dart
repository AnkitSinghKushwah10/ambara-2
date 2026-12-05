import 'package:material_ui/material_ui.dart';
import 'package:flutter_animate/flutter_animate.dart';
import '../i18n.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets/ui.dart';
import 'addresses.dart';
import 'auth.dart';
import 'help.dart';
import 'orders.dart';
import 'profile.dart';

class AccountScreen extends StatelessWidget {
  const AccountScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final s = Scope.of(context);
    if (!s.signedIn) return const AuthScreen(embedded: true);
    final u = s.user!;
    final initials = u.name.trim().split(RegExp(r'\s+')).take(2).map((w) => w.isEmpty ? '' : w[0].toUpperCase()).join();
    void push(Widget w) => Navigator.of(context).push(MaterialPageRoute(builder: (_) => w));

    return Scaffold(
      body: ListView(padding: EdgeInsets.zero, children: [
        Container(
          padding: EdgeInsets.fromLTRB(22, MediaQuery.paddingOf(context).top + 28, 22, 30),
          decoration: const BoxDecoration(gradient: A.heroGradient),
          child: Stack(clipBehavior: Clip.none, children: [
            const Positioned(right: -130, top: -110, child: Mandala(size: 320, opacity: .18)),
            Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Container(
                width: 72,
                height: 72,
                alignment: Alignment.center,
                decoration: BoxDecoration(shape: BoxShape.circle, border: Border.all(color: A.zari, width: 1.5), color: A.deep),
                child: Text(initials, style: A.display(28, color: A.zari)),
              ).animate().scale(begin: const Offset(.6, .6), duration: 600.ms, curve: Curves.easeOutBack),
              const SizedBox(height: 16),
              Text('Namaste,', style: A.body(14, color: A.mut)),
              Text(u.name, style: A.display(36)).reveal(),
              Text(u.email, style: A.body(14, color: const Color(0xFFDDD6C8))),
            ]),
          ]),
        ),
        const SizedBox(height: 10),
        _Tile(Icons.receipt_long_outlined, tr('My orders'), tr('Track, view and cancel'), () => push(const OrdersScreen()), 0),
        _Tile(Icons.location_on_outlined, tr('Addresses'), tr('Delivery and billing'), () => push(const AddressesScreen()), 1),
        _Tile(Icons.person_outline, tr('Profile and password'), tr('Name, phone, password'), () => push(const ProfileScreen()), 2),
        _Tile(Icons.language, tr('Language'), languages[s.language]!, () => showLanguagePicker(context), 3),
        _Tile(Icons.currency_exchange, tr('Currency'), tr('Prices shown in {code}', {'code': s.currency.code}), () => _pickCurrency(context), 3),
        Padding(padding: EdgeInsets.fromLTRB(22, 26, 22, 8), child: Eyebrow(tr('Help'))),
        for (final (i, p) in (s.site?.pages ?? []).indexed)
          _Tile(Icons.article_outlined, tr(p['title']), null, () => push(HelpScreen(slug: p['slug'], title: p['title'])), 4 + i),
        const SizedBox(height: 20),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 22),
          child: Btn(tr('Sign out'), style: BtnStyle.line, icon: Icons.logout, onTap: () async {
            final ok = await showDialog<bool>(
              context: context,
              builder: (c) => AlertDialog(
                backgroundColor: A.deep,
                title: Text(tr('Sign out?'), style: A.display(26)),
                content: Text(tr('Your bag on this phone will be cleared. It stays saved in your account.'), style: A.body(14, color: A.mut)),
                actions: [
                  TextButton(onPressed: () => Navigator.pop(c, false), child: Text(tr('Stay'), style: A.body(14, color: A.ink))),
                  TextButton(onPressed: () => Navigator.pop(c, true), child: Text(tr('Sign out'), style: A.body(14, color: A.rani))),
                ],
              ),
            );
            if (ok == true) s.signOut();
          }),
        ),
        const SizedBox(height: 130),
      ]),
    );
  }

  void _pickCurrency(BuildContext context) {
    final s = Scope.read(context);
    showModalBottomSheet(
      context: context,
      backgroundColor: A.deep,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
      builder: (c) => SafeArea(
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          const SizedBox(height: 10),
          Container(width: 40, height: 4, decoration: BoxDecoration(color: A.line, borderRadius: BorderRadius.circular(2))),
          Padding(padding: const EdgeInsets.all(18), child: Text(tr('Show prices in'), style: A.display(26))),
          for (final cur in s.site?.currencies ?? [])
            ListTile(
              title: Text('${cur.code}  ${cur.symbol}', style: A.body(16)),
              subtitle: Text(cur.code == 'INR' ? tr('Orders are charged in INR') : '₹1 = ${cur.symbol.trim()}${cur.rate}', style: A.body(12.5, color: A.mut)),
              trailing: s.currency.code == cur.code ? const Icon(Icons.check_circle, color: A.zari) : null,
              onTap: () {
                s.setCurrency(cur);
                Navigator.pop(c);
              },
            ),
          const SizedBox(height: 10),
        ]),
      ),
    );
  }
}

class _Tile extends StatelessWidget {
  final IconData icon;
  final String title;
  final String? sub;
  final VoidCallback onTap;
  final int i;
  const _Tile(this.icon, this.title, this.sub, this.onTap, this.i);
  @override
  Widget build(BuildContext context) => ListTile(
        contentPadding: const EdgeInsets.symmetric(horizontal: 22, vertical: 2),
        leading: Container(
          width: 42,
          height: 42,
          decoration: BoxDecoration(shape: BoxShape.circle, border: Border.all(color: A.zari.withValues(alpha: .45))),
          child: Icon(icon, color: A.zari, size: 20),
        ),
        title: Text(title, style: A.body(15.5)),
        subtitle: sub == null ? null : Text(sub!, style: A.body(12.5, color: A.mut)),
        trailing: const Icon(Icons.chevron_right, color: A.mut),
        onTap: onTap,
      ).reveal(i: i);
}

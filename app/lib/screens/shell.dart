import 'dart:ui';
import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:flutter_animate/flutter_animate.dart';
import '../i18n.dart';
import '../state.dart';
import '../theme.dart';
import 'account.dart';
import 'bag.dart';
import 'home.dart';
import 'shop.dart';

/// Main frame: four tabs and a floating glass tab bar.
final shellKey = GlobalKey<ShellState>();

class Shell extends StatefulWidget {
  const Shell({super.key});
  static ShellState? of(BuildContext c) => shellKey.currentState;
  @override
  State<Shell> createState() => ShellState();
}

class ShellState extends State<Shell> {
  int tab = 0;
  final shopKey = GlobalKey<ShopScreenState>();
  final _keys = List.generate(4, (_) => GlobalKey<NavigatorState>());

  /// Jump to the Shop tab, optionally with a filter already chosen.
  void goShop([String? filter]) {
    setState(() => tab = 1);
    _keys[1].currentState?.popUntil((r) => r.isFirst);
    if (filter != null) WidgetsBinding.instance.addPostFrameCallback((_) => shopKey.currentState?.setFilter(filter));
  }

  /// Close anything pushed over the tabs and open the bag.
  void goBag(BuildContext from) {
    Navigator.of(from, rootNavigator: true).popUntil((r) => r.isFirst);
    setState(() => tab = 2);
  }

  void go(int i) {
    HapticFeedback.selectionClick();
    if (i == 3) Scope.read(context).refreshOrders();
    if (i == tab) {
      _keys[i].currentState?.popUntil((r) => r.isFirst);
    } else {
      setState(() => tab = i);
    }
  }

  Widget _nav(int i, Widget root) => Navigator(
        key: _keys[i],
        onGenerateRoute: (_) => MaterialPageRoute(builder: (_) => root),
      );

  @override
  Widget build(BuildContext context) {
    final s = Scope.of(context);
    final pages = [
      _nav(0, const HomeScreen()),
      _nav(1, ShopScreen(key: shopKey)),
      _nav(2, const BagScreen()),
      _nav(3, const AccountScreen()),
    ];
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) async {
        if (didPop) return;
        final nav = _keys[tab].currentState!;
        if (nav.canPop()) {
          nav.pop();
        } else if (tab != 0) {
          setState(() => tab = 0);
        } else {
          SystemNavigator.pop();
        }
      },
      child: Scaffold(
        extendBody: true,
        body: IndexedStack(index: tab, children: [
          for (var i = 0; i < pages.length; i++)
            AnimatedOpacity(opacity: i == tab ? 1 : 0, duration: 300.ms, child: pages[i]),
        ]),
        bottomNavigationBar: _TabBar(tab: tab, onTap: go, bagCount: s.bagCount, updates: s.updateCount),
      ),
    );
  }
}

class _TabBar extends StatelessWidget {
  final int tab, bagCount, updates;
  final ValueChanged<int> onTap;
  const _TabBar({required this.tab, required this.onTap, required this.bagCount, this.updates = 0});
  static const _items = [
    (Icons.home_outlined, Icons.home_rounded, 'Home'),
    (Icons.grid_view_outlined, Icons.grid_view_rounded, 'Shop'),
    (Icons.shopping_bag_outlined, Icons.shopping_bag, 'Bag'),
    (Icons.person_outline, Icons.person, 'Account'),
  ];
  @override
  Widget build(BuildContext context) {
    final bottom = MediaQuery.paddingOf(context).bottom;
    return Padding(
      padding: EdgeInsets.fromLTRB(16, 0, 16, bottom > 0 ? bottom : 12),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(32),
        child: BackdropFilter(
          filter: ImageFilter.blur(sigmaX: 18, sigmaY: 18),
          child: Container(
            height: 66,
            decoration: BoxDecoration(
              color: A.deep.withValues(alpha: .78),
              borderRadius: BorderRadius.circular(32),
              border: Border.all(color: A.zari.withValues(alpha: .22)),
            ),
            child: LayoutBuilder(builder: (context, c) {
              final w = c.maxWidth / _items.length;
              return Stack(children: [
                AnimatedPositioned(
                  duration: 420.ms,
                  curve: Curves.easeOutBack,
                  left: w * tab + 8,
                  top: 8,
                  width: w - 16,
                  height: 50,
                  child: Container(decoration: BoxDecoration(color: A.zari.withValues(alpha: .14), borderRadius: BorderRadius.circular(25))),
                ),
                Row(children: [
                  for (var i = 0; i < _items.length; i++)
                    Expanded(
                      child: Semantics(
                        button: true,
                        selected: i == tab,
                        label: [tr(_items[i].$3), if (i == 2 && bagCount > 0) tr('{n} in bag', {'n': bagCount}), if (i == 3 && updates > 0) tr('Order updates')].join(', '),
                        excludeSemantics: true,
                        child: GestureDetector(
                        behavior: HitTestBehavior.opaque,
                        onTap: () => onTap(i),
                        child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
                          Stack(clipBehavior: Clip.none, children: [
                            AnimatedSwitcher(
                              duration: 250.ms,
                              transitionBuilder: (c, a) => ScaleTransition(scale: a, child: c),
                              child: Icon(i == tab ? _items[i].$2 : _items[i].$1, key: ValueKey(i == tab), color: i == tab ? A.zari : A.mut, size: 24),
                            ),
                            if (i == 2 && bagCount > 0)
                              Positioned(
                                right: -9,
                                top: -5,
                                child: Container(
                                  constraints: const BoxConstraints(minWidth: 18),
                                  height: 18,
                                  padding: const EdgeInsets.symmetric(horizontal: 4),
                                  decoration: BoxDecoration(color: A.rani, borderRadius: BorderRadius.circular(9)),
                                  alignment: Alignment.center,
                                  child: Text('$bagCount', style: A.body(10.5, color: Colors.white, weight: FontWeight.w600, height: 1)),
                                ).animate(key: ValueKey(bagCount)).scale(begin: const Offset(.4, .4), duration: 400.ms, curve: Curves.elasticOut),
                              ),
                            if (i == 3 && updates > 0)
                              Positioned(
                                right: -3,
                                top: -2,
                                child: Container(width: 10, height: 10, decoration: BoxDecoration(color: A.rani, shape: BoxShape.circle, border: Border.all(color: A.deep, width: 1.5)))
                                    .animate(onPlay: (c) => c.repeat(reverse: true))
                                    .scale(begin: const Offset(.8, .8), end: const Offset(1.15, 1.15), duration: 900.ms),
                              ),
                          ]),
                          const SizedBox(height: 3),
                          Text(tr(_items[i].$3), style: A.body(10.5, color: i == tab ? A.zari : A.mut, spacing: .4, height: 1.2)),
                        ]),
                      ),
                      ),
                    ),
                ]),
              ]);
            }),
          ),
        ),
      ),
    );
  }
}

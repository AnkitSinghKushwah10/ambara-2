import 'dart:ui';
import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:flutter_animate/flutter_animate.dart';
import '../api.dart';
import '../i18n.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets/ui.dart';
import 'shell.dart';

class ProductScreen extends StatefulWidget {
  final Product p;
  final String? hero;
  const ProductScreen(this.p, {super.key, this.hero});
  @override
  State<ProductScreen> createState() => _ProductScreenState();
}

class _ProductScreenState extends State<ProductScreen> {
  String? size;
  bool added = false;
  final _scroll = ScrollController();
  final _sizeKey = GlobalKey();
  double _off = 0;

  @override
  void initState() {
    super.initState();
    if (widget.p.sizes.length == 1) size = widget.p.sizes.first;
    _scroll.addListener(() => setState(() => _off = _scroll.offset));
  }

  @override
  void dispose() {
    _scroll.dispose();
    super.dispose();
  }

  // The pinned buy bar: 14 padding + 54 button + 14 padding.
  static const double _buyBarHeight = 82;

  void _add() {
    if (size == null) {
      HapticFeedback.heavyImpact();
      toast(context, tr('Please choose a size first'), error: true, above: _buyBarHeight);
      // Bring the size picker into view so the shopper can see what to tap.
      final ctx = _sizeKey.currentContext;
      if (ctx != null) Scrollable.ensureVisible(ctx, alignment: .3, duration: 500.ms, curve: A.ease);
      return;
    }
    HapticFeedback.mediumImpact();
    Scope.read(context).addToBag(widget.p.id, size!);
    setState(() => added = true);
  }

  @override
  Widget build(BuildContext context) {
    final s = Scope.of(context);
    final p = widget.p;
    final h = MediaQuery.sizeOf(context).height;
    final top = MediaQuery.paddingOf(context).top;
    final related = s.products.where((x) => x.id != p.id && x.kind == p.kind && (p.isPair || x.category == p.category)).take(6).toList();
    final more = related.length < 4 ? s.products.where((x) => x.id != p.id && !x.isPair && !related.contains(x)).take(4 - related.length) : const <Product>[];
    final imgH = h * .66;
    final barSolid = ((_off - imgH + 140) / 80).clamp(0.0, 1.0);

    return Scaffold(
      body: Stack(children: [
        CustomScrollView(controller: _scroll, slivers: [
          SliverToBoxAdapter(
            child: SizedBox(
              height: imgH,
              child: Stack(fit: StackFit.expand, children: [
                // Stretch on overscroll, parallax on scroll.
                Transform.translate(
                  offset: Offset(0, _off > 0 ? _off * .4 : _off),
                  child: Transform.scale(
                    scale: _off < 0 ? 1 + (-_off / imgH) : 1,
                    alignment: Alignment.bottomCenter,
                    child: Hero(tag: widget.hero ?? 'pd-${p.id}', child: Photo(p.image, w: 1080)),
                  ),
                ),
                const DecoratedBox(decoration: BoxDecoration(gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [Color(0x6614122A), Color(0x0014122A), Color(0x0014122A), A.night], stops: [0, .2, .7, 1]))),
                if (p.tag != null)
                  Positioned(left: 20, bottom: 26, child: Container(padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4), color: A.deep.withValues(alpha: .85), child: Text(tr(p.tag!), style: A.body(12, color: A.zari, spacing: .8)))),
              ]),
            ),
          ),
          SliverPadding(
            padding: const EdgeInsets.fromLTRB(20, 6, 20, 0),
            sliver: SliverList.list(children: [
              Text(p.isPair ? (p.details['dv'] ?? p.town).toString() : tr('Handwoven in {town}', {'town': p.town}), style: p.isPair ? A.deva(15) : A.body(14, color: A.zari, spacing: .5)).reveal(),
              const SizedBox(height: 6),
              Text(p.name, style: A.display(40, height: 1.05)).reveal(i: 1),
              const SizedBox(height: 12),
              Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
                Text(s.money(p.price), style: A.display(30)),
                const SizedBox(width: 10),
                Expanded(child: Padding(padding: const EdgeInsets.only(bottom: 4), child: Text(p.isPair ? tr('for the pair, incl. taxes') : tr('incl. taxes'), style: A.body(12.5, color: A.mut)))),
              ]).reveal(i: 2),
              const SizedBox(height: 16),
              Text(p.description, style: A.body(16, color: A.mut, height: 1.6)).reveal(i: 3),
              const SizedBox(height: 22),
              if (p.sizes.length > 1) ...[
                Row(key: _sizeKey, children: [
                  Text(tr('SIZE'), style: A.eyebrow(color: A.ink)),
                  const Spacer(),
                  if (s.site?.pages.any((x) => x['slug'] == 'size-guide') == true) Text(tr('Size guide in Help'), style: A.body(12, color: A.mut)),
                ]),
                const SizedBox(height: 10),
                Wrap(spacing: 10, runSpacing: 10, children: [
                  for (final z in p.sizes)
                    GestureDetector(
                      onTap: () {
                        HapticFeedback.selectionClick();
                        setState(() {
                          size = z;
                          added = false;
                        });
                      },
                      child: AnimatedContainer(
                        duration: 220.ms,
                        width: 56,
                        height: 50,
                        alignment: Alignment.center,
                        decoration: BoxDecoration(
                          color: size == z ? A.ink : Colors.transparent,
                          border: Border.all(color: size == z ? A.ink : A.line),
                          borderRadius: BorderRadius.circular(2),
                        ),
                        child: Text(z, style: A.body(14, color: size == z ? A.deep : A.ink, weight: FontWeight.w500)),
                      ),
                    ),
                ]),
                const SizedBox(height: 24),
              ],
              _Details(p).reveal(i: 4),
              const SizedBox(height: 24),
              const _Perks(),
            ]),
          ),
          if (related.isNotEmpty || more.isNotEmpty) ...[
            SliverToBoxAdapter(child: Padding(padding: const EdgeInsets.only(top: 40), child: SectionHead(tr('You may also love'), p.isPair ? tr('More pairs') : tr('More {category}', {'category': tr(p.category).toLowerCase()})))),
            SliverToBoxAdapter(
              child: SizedBox(
                height: 360,
                child: ListView(
                  scrollDirection: Axis.horizontal,
                  padding: const EdgeInsets.symmetric(horizontal: 20),
                  children: [
                    for (final (i, x) in [...related, ...more].indexed) Padding(padding: const EdgeInsets.only(right: 14), child: ProductCard(x, width: 200, index: i, hero: 'rel-${p.id}')),
                  ],
                ),
              ),
            ),
          ],
          const SliverToBoxAdapter(child: SizedBox(height: 140)),
        ]),
        // Top bar: glass buttons, title appears once the photo scrolls away.
        Positioned(
          top: 0,
          left: 0,
          right: 0,
          child: Container(
            padding: EdgeInsets.fromLTRB(12, top + 6, 12, 8),
            color: A.night.withValues(alpha: barSolid * .95),
            child: Row(children: [
              _Glass(icon: Icons.arrow_back, onTap: () => Navigator.of(context).pop()),
              Expanded(child: Opacity(opacity: barSolid, child: Text(p.name, style: A.display(19), textAlign: TextAlign.center, maxLines: 1, overflow: TextOverflow.ellipsis))),
              _Glass(icon: Icons.shopping_bag_outlined, badge: s.bagCount, onTap: () => Shell.of(context)?.goBag(context)),
            ]),
          ),
        ),
        // Sticky buy bar.
        Positioned(
          left: 0,
          right: 0,
          bottom: 0,
          child: ClipRect(
            child: BackdropFilter(
              filter: ImageFilter.blur(sigmaX: 16, sigmaY: 16),
              child: Container(
                padding: EdgeInsets.fromLTRB(20, 14, 20, 14 + MediaQuery.paddingOf(context).bottom),
                decoration: BoxDecoration(color: A.night.withValues(alpha: .82), border: const Border(top: BorderSide(color: A.line))),
                child: AnimatedSwitcher(
                  duration: 350.ms,
                  transitionBuilder: (c, a) => FadeTransition(opacity: a, child: SlideTransition(position: Tween(begin: const Offset(0, .3), end: Offset.zero).animate(a), child: c)),
                  child: added
                      ? Row(key: const ValueKey('added'), children: [
                          Expanded(child: Btn(tr('Keep shopping'), style: BtnStyle.line, onTap: () => Navigator.of(context).pop())),
                          const SizedBox(width: 12),
                          Expanded(child: Btn(tr('View bag'), icon: Icons.check, onTap: () => Shell.of(context)?.goBag(context))),
                        ])
                      : Btn(
                          key: const ValueKey('add'),
                          p.inStock ? tr('Add to bag') : tr('Order, made for you'),
                          icon: Icons.shopping_bag_outlined,
                          onTap: _add,
                        ),
                ),
              ),
            ),
          ),
        ).animate().moveY(begin: 100, end: 0, delay: 300.ms, duration: 600.ms, curve: A.ease),
      ]),
    );
  }
}

class _Glass extends StatelessWidget {
  final IconData icon;
  final VoidCallback onTap;
  final int badge;
  const _Glass({required this.icon, required this.onTap, this.badge = 0});
  @override
  Widget build(BuildContext context) => GestureDetector(
        onTap: onTap,
        child: Stack(clipBehavior: Clip.none, children: [
          ClipOval(
            child: BackdropFilter(
              filter: ImageFilter.blur(sigmaX: 12, sigmaY: 12),
              child: Container(width: 44, height: 44, color: A.deep.withValues(alpha: .5), child: Icon(icon, color: A.ink, size: 22)),
            ),
          ),
          if (badge > 0)
            Positioned(
              right: -2,
              top: -2,
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 5),
                constraints: const BoxConstraints(minWidth: 18),
                height: 18,
                alignment: Alignment.center,
                decoration: BoxDecoration(color: A.rani, borderRadius: BorderRadius.circular(9)),
                child: Text('$badge', style: A.body(10.5, color: Colors.white, weight: FontWeight.w600, height: 1)),
              ).animate(key: ValueKey(badge)).scale(begin: const Offset(.3, .3), curve: Curves.elasticOut, duration: 500.ms),
            ),
        ]),
      );
}

class _Details extends StatelessWidget {
  final Product p;
  const _Details(this.p);
  @override
  Widget build(BuildContext context) {
    final rows = <(String, String)>[
      if (p.isPair) ...[
        (tr('For her'), '${p.details['her'] ?? ''}'),
        (tr('For him'), '${p.details['him'] ?? ''}'),
      ] else ...[
        (tr('Fabric'), p.fabric ?? ''),
        if (p.weeks != null) (tr('On the loom'), p.weeks == 1 ? tr('1 week') : tr('{n} weeks', {'n': p.weeks})),
        (tr('Category'), tr(p.category)),
      ],
      (tr('Woven in'), p.town),
      (tr('Availability'), p.inStock ? tr('In stock, ships in 3 to 5 days') : tr('Made to order')),
    ];
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 8),
      decoration: const BoxDecoration(border: Border.symmetric(horizontal: BorderSide(color: A.line))),
      child: Column(children: [
        for (final r in rows)
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 8),
            child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              SizedBox(width: 110, child: Text(r.$1, style: A.body(14, color: A.mut))),
              Expanded(child: Text(r.$2, style: A.body(14))),
            ]),
          ),
      ]),
    );
  }
}

class _Perks extends StatelessWidget {
  const _Perks();
  static const _p = [
    (Icons.auto_awesome_outlined, 'Handwoven, always', 'Comes with an authenticity card.'),
    (Icons.local_shipping_outlined, 'Insured shipping', 'Free across India, in a signature box.'),
    (Icons.swap_horiz, 'Easy exchange', 'Within 7 days of delivery.'),
    (Icons.chat_bubble_outline, 'Personal styling', 'Talk to a stylist on WhatsApp.'),
  ];
  @override
  Widget build(BuildContext context) => Column(children: [
        for (final (i, x) in _p.indexed)
          Padding(
            padding: const EdgeInsets.only(bottom: 14),
            child: Row(children: [
              Container(
                width: 42,
                height: 42,
                decoration: BoxDecoration(shape: BoxShape.circle, border: Border.all(color: A.zari.withValues(alpha: .5))),
                child: Icon(x.$1, color: A.zari, size: 20),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(tr(x.$2), style: A.display(19)),
                  Text(tr(x.$3), style: A.body(13, color: A.mut)),
                ]),
              ),
            ]).reveal(i: i),
          ),
      ]);
}

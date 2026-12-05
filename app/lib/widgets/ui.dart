import 'dart:math' as math;
import 'package:cached_network_image/cached_network_image.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:flutter_animate/flutter_animate.dart';
import '../api.dart';
import '../config.dart';
import '../i18n.dart';
import '../state.dart';
import '../theme.dart';
import '../screens/product.dart';

/// Network photo with a soft indigo placeholder and a fade-in.
class Photo extends StatelessWidget {
  final String? path;
  final int w;
  final BoxFit fit;
  final Alignment alignment;
  const Photo(this.path, {super.key, this.w = 828, this.fit = BoxFit.cover, this.alignment = Alignment.center});
  @override
  Widget build(BuildContext context) {
    final url = imageUrl(path, w: w, q: w > 900 ? 85 : 75);
    if (url.isEmpty) return const ColoredBox(color: A.deep2);
    return CachedNetworkImage(
      imageUrl: url,
      fit: fit,
      alignment: alignment,
      fadeInDuration: const Duration(milliseconds: 500),
      placeholder: (_, _) => const ColoredBox(color: A.deep2, child: Center(child: Shimmer())),
      errorWidget: (_, _, _) => const ColoredBox(color: A.deep2, child: Icon(Icons.image_not_supported_outlined, color: A.mut)),
    );
  }
}

class Shimmer extends StatelessWidget {
  const Shimmer({super.key});
  @override
  Widget build(BuildContext context) => Container(width: 40, height: 1, color: A.zari.withValues(alpha: .5))
      .animate(onPlay: (c) => c.repeat(reverse: true))
      .scaleX(begin: .2, end: 1, duration: 900.ms, curve: Curves.easeInOut);
}

class Eyebrow extends StatelessWidget {
  final String text;
  final Color color;
  const Eyebrow(this.text, {super.key, this.color = A.zari});
  @override
  Widget build(BuildContext context) => Text(text.toUpperCase(), style: A.eyebrow(color: color));
}

/// The gold thread divider used between sections.
class ZariRule extends StatelessWidget {
  final double width;
  const ZariRule({super.key, this.width = 56});
  @override
  Widget build(BuildContext context) => Row(mainAxisSize: MainAxisSize.min, children: [
        Container(width: width, height: 1, color: A.zari),
        Transform.rotate(angle: math.pi / 4, child: Container(width: 6, height: 6, margin: const EdgeInsets.symmetric(horizontal: 6), color: A.zari)),
        Container(width: width, height: 1, color: A.zari),
      ]);
}

enum BtnStyle { gold, line, dark }

class Btn extends StatefulWidget {
  final String label;
  final VoidCallback? onTap;
  final BtnStyle style;
  final bool busy, expand;
  final IconData? icon;
  const Btn(this.label, {super.key, this.onTap, this.style = BtnStyle.gold, this.busy = false, this.expand = true, this.icon});
  @override
  State<Btn> createState() => _BtnState();
}

class _BtnState extends State<Btn> {
  bool _down = false;
  @override
  Widget build(BuildContext context) {
    final gold = widget.style == BtnStyle.gold;
    final bg = switch (widget.style) { BtnStyle.gold => A.zari, BtnStyle.dark => A.deep, BtnStyle.line => Colors.transparent };
    final fg = gold ? A.deep : A.ink;
    final enabled = widget.onTap != null && !widget.busy;
    return GestureDetector(
      onTapDown: enabled ? (_) => setState(() => _down = true) : null,
      onTapUp: enabled ? (_) => setState(() => _down = false) : null,
      onTapCancel: () => setState(() => _down = false),
      onTap: enabled
          ? () {
              HapticFeedback.lightImpact();
              widget.onTap!();
            }
          : null,
      child: AnimatedScale(
        scale: _down ? .97 : 1,
        duration: 120.ms,
        child: AnimatedOpacity(
          opacity: enabled || widget.busy ? 1 : .5,
          duration: 200.ms,
          child: Container(
            height: 54,
            width: widget.expand ? double.infinity : null,
            padding: const EdgeInsets.symmetric(horizontal: 16),
            decoration: BoxDecoration(
              color: bg,
              border: widget.style == BtnStyle.line ? Border.all(color: A.zari.withValues(alpha: .6)) : null,
              borderRadius: BorderRadius.circular(2),
              gradient: gold ? const LinearGradient(colors: [A.zariLight, A.zari, Color(0xFFB08F4E)]) : null,
              boxShadow: gold ? [BoxShadow(color: A.zari.withValues(alpha: .25), blurRadius: 24, offset: const Offset(0, 8))] : null,
            ),
            alignment: Alignment.center,
            child: widget.busy
                ? SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2, color: fg))
                : Row(mainAxisSize: MainAxisSize.min, children: [
                    if (widget.icon != null) ...[Icon(widget.icon, size: 18, color: fg), const SizedBox(width: 10)],
                    // Long labels in Dutch or French shrink to fit instead of overflowing.
                    Flexible(child: FittedBox(fit: BoxFit.scaleDown, child: Text(widget.label.toUpperCase(), maxLines: 1, style: A.body(13, color: fg, weight: FontWeight.w500, spacing: 1.8)))),
                  ]),
          ),
        ),
      ),
    );
  }
}

/// Fades and lifts its child into place the first time it is built.
extension Reveal on Widget {
  Widget reveal({int i = 0, double dy = 24}) => animate(delay: (60 * i).ms)
      .fadeIn(duration: 600.ms, curve: A.ease)
      .moveY(begin: dy, end: 0, duration: 700.ms, curve: A.ease);
}

class ProductCard extends StatelessWidget {
  final Product p;
  final double? width;
  final int index;
  final String hero;
  const ProductCard(this.p, {super.key, this.width, this.index = 0, this.hero = 'g'});
  @override
  Widget build(BuildContext context) {
    final s = Scope.of(context);
    return SizedBox(
      width: width,
      child: Semantics(
        button: true,
        label: '${p.name}, ${s.money(p.price)}',
        child: Pressable(
        onTap: () => openProduct(context, p, hero: '$hero-${p.id}'),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          AspectRatio(
            aspectRatio: 4 / 5,
            child: Stack(fit: StackFit.expand, children: [
              Hero(tag: '$hero-${p.id}', child: ClipRect(child: Photo(p.image))),
              const DecoratedBox(decoration: BoxDecoration(gradient: LinearGradient(begin: Alignment.center, end: Alignment.bottomCenter, colors: [Colors.transparent, Color(0x99000000)]))),
              if (p.tag != null)
                Positioned(top: 10, left: 10, child: Container(padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3), color: A.deep.withValues(alpha: .85), child: Text(tr(p.tag!), style: A.body(10.5, color: A.zari, spacing: .8)))),
              Positioned(top: 6, right: 6, child: WishButton(p, size: 34)),
              Positioned(
                right: 8,
                bottom: 8,
                child: QuickAdd(p),
              ),
            ]),
          ),
          const SizedBox(height: 10),
          Text(p.isPair ? (p.details['dv'] ?? p.town).toString() : p.townShort, style: A.body(11.5, color: A.zari, spacing: .4), maxLines: 1, overflow: TextOverflow.ellipsis),
          const SizedBox(height: 2),
          Flexible(child: Text(p.name, style: A.display(19, height: 1.15), maxLines: 2, overflow: TextOverflow.ellipsis)),
          const SizedBox(height: 4),
          Text(s.money(p.price), style: A.body(14, weight: FontWeight.w500)),
        ]),
      ),
      ),
    ).reveal(i: index % 6);
  }
}

/// Link to a piece on the website, for sharing.
String productLink(Product p) => '${Config.baseUrl}/product/${p.id}';

/// Heart that saves a piece to the wishlist.
class WishButton extends StatelessWidget {
  final Product p;
  final double size;
  const WishButton(this.p, {super.key, this.size = 44});
  @override
  Widget build(BuildContext context) {
    final s = Scope.of(context);
    final on = s.wished(p.id);
    return Semantics(
      button: true,
      toggled: on,
      label: on ? tr('Remove from wishlist') : tr('Save to wishlist'),
      child: GestureDetector(
        onTap: () {
          HapticFeedback.lightImpact();
          final added = s.toggleWish(p.id);
          toast(context, added ? tr('Saved to your wishlist') : tr('Removed from your wishlist'));
        },
        child: Container(
          width: size,
          height: size,
          decoration: BoxDecoration(shape: BoxShape.circle, color: A.deep.withValues(alpha: .55)),
          child: Icon(on ? Icons.favorite : Icons.favorite_border, size: size * .5, color: on ? A.rani : A.ink)
              .animate(key: ValueKey(on))
              .scale(begin: const Offset(.5, .5), end: const Offset(1, 1), duration: 450.ms, curve: Curves.elasticOut),
        ),
      ),
    );
  }
}

/// The round + button on a card: adds the first size straight to the bag.
class QuickAdd extends StatelessWidget {
  final Product p;
  const QuickAdd(this.p, {super.key});
  @override
  Widget build(BuildContext context) => Material(
        color: A.ink,
        shape: const CircleBorder(),
        child: InkWell(
          customBorder: const CircleBorder(),
          onTap: () {
            if (p.sizes.length > 1) return openProduct(context, p);
            HapticFeedback.mediumImpact();
            Scope.read(context).addToBag(p.id, p.sizes.isEmpty ? 'Free' : p.sizes.first);
            toast(context, tr('{name} is in your bag', {'name': p.name}));
          },
          child: const SizedBox(width: 36, height: 36, child: Icon(Icons.add, size: 20, color: A.deep)),
        ),
      );
}

class Pressable extends StatefulWidget {
  final Widget child;
  final VoidCallback onTap;
  const Pressable({super.key, required this.child, required this.onTap});
  @override
  State<Pressable> createState() => _PressableState();
}

class _PressableState extends State<Pressable> {
  bool _d = false;
  @override
  Widget build(BuildContext context) => GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTapDown: (_) => setState(() => _d = true),
        onTapUp: (_) => setState(() => _d = false),
        onTapCancel: () => setState(() => _d = false),
        onTap: widget.onTap,
        child: AnimatedScale(scale: _d ? .97 : 1, duration: 140.ms, curve: Curves.easeOut, child: widget.child),
      );
}

void openProduct(BuildContext context, Product p, {String? hero}) {
  Navigator.of(context, rootNavigator: true).push(PageRouteBuilder(
    transitionDuration: 650.ms,
    reverseTransitionDuration: 450.ms,
    pageBuilder: (_, _, _) => ProductScreen(p, hero: hero),
    transitionsBuilder: (_, a, _, child) => FadeTransition(opacity: CurvedAnimation(parent: a, curve: Curves.easeOut), child: child),
  ));
}

/// Shows a floating message. Pass [above] on screens with a pinned bottom bar
/// (like the product buy bar) so the message sits above it instead of covering it.
void toast(BuildContext context, String msg, {bool error = false, double above = 0}) {
  ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(
      margin: EdgeInsets.fromLTRB(16, 0, 16, 12 + above),
      content: Row(children: [
        Icon(error ? Icons.error_outline : Icons.check_circle_outline, color: error ? A.rani : A.zari, size: 20),
        const SizedBox(width: 12),
        Expanded(child: Text(msg)),
      ]),
      duration: const Duration(seconds: 3),
    ));
}

/// A slowly turning mandala drawn in gold line, the site's signature ornament.
class Mandala extends StatelessWidget {
  final double size, opacity;
  final bool spin;
  const Mandala({super.key, this.size = 320, this.opacity = .18, this.spin = true});
  @override
  Widget build(BuildContext context) {
    Widget w = CustomPaint(size: Size.square(size), painter: _MandalaPainter(A.zari.withValues(alpha: opacity)));
    if (spin) w = w.animate(onPlay: (c) => c.repeat()).rotate(duration: 120.seconds);
    return IgnorePointer(child: w);
  }
}

class _MandalaPainter extends CustomPainter {
  final Color c;
  _MandalaPainter(this.c);
  @override
  void paint(Canvas canvas, Size s) {
    final p = Paint()
      ..color = c
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1;
    final o = s.center(Offset.zero);
    final r = s.width / 2;
    for (final f in [1.0, .82, .6, .34, .16]) {
      canvas.drawCircle(o, r * f, p);
    }
    for (var i = 0; i < 24; i++) {
      final a = i * math.pi / 12;
      final path = Path()
        ..moveTo(o.dx + math.cos(a) * r * .34, o.dy + math.sin(a) * r * .34)
        ..quadraticBezierTo(o.dx + math.cos(a + .2) * r * .7, o.dy + math.sin(a + .2) * r * .7, o.dx + math.cos(a) * r * .98, o.dy + math.sin(a) * r * .98)
        ..quadraticBezierTo(o.dx + math.cos(a - .2) * r * .7, o.dy + math.sin(a - .2) * r * .7, o.dx + math.cos(a) * r * .34, o.dy + math.sin(a) * r * .34);
      canvas.drawPath(path, p);
    }
    for (var i = 0; i < 12; i++) {
      final a = i * math.pi / 6 + math.pi / 12;
      canvas.drawCircle(Offset(o.dx + math.cos(a) * r * .6, o.dy + math.sin(a) * r * .6), r * .06, p);
    }
  }

  @override
  bool shouldRepaint(_MandalaPainter old) => old.c != c;
}

/// Section heading: eyebrow, display title and an optional action.
class SectionHead extends StatelessWidget {
  final String eyebrow, title;
  final String? action;
  final VoidCallback? onAction;
  const SectionHead(this.eyebrow, this.title, {super.key, this.action, this.onAction});
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.fromLTRB(20, 0, 20, 16),
        child: Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Eyebrow(eyebrow),
              const SizedBox(height: 6),
              Text(title, style: A.display(32)),
            ]),
          ),
          if (action != null)
            TextButton(
              onPressed: onAction,
              child: Row(mainAxisSize: MainAxisSize.min, children: [
                Text(action!, style: A.body(13, color: A.zari, spacing: .6)),
                const SizedBox(width: 4),
                const Icon(Icons.arrow_forward, size: 16, color: A.zari),
              ]),
            ),
        ]).reveal(),
      );
}

class Empty extends StatelessWidget {
  final String title, text;
  final IconData icon;
  final Widget? action;
  const Empty({super.key, required this.title, required this.text, this.icon = Icons.auto_awesome_outlined, this.action});
  @override
  Widget build(BuildContext context) => Center(
        child: Padding(
          padding: const EdgeInsets.all(32),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            Stack(alignment: Alignment.center, children: [
              const Mandala(size: 160, opacity: .3),
              Icon(icon, size: 36, color: A.zari),
            ]),
            const SizedBox(height: 18),
            Text(title, style: A.display(30), textAlign: TextAlign.center),
            const SizedBox(height: 8),
            Text(text, style: A.body(15, color: A.mut), textAlign: TextAlign.center),
            if (action != null) ...[const SizedBox(height: 24), action!],
          ]).reveal(),
        ),
      );
}

class Panel extends StatelessWidget {
  final Widget child;
  final EdgeInsets padding;
  const Panel({super.key, required this.child, this.padding = const EdgeInsets.all(18)});
  @override
  Widget build(BuildContext context) => Container(
        padding: padding,
        decoration: BoxDecoration(color: A.surface, border: Border.all(color: A.line), borderRadius: BorderRadius.circular(4)),
        child: child,
      );
}

const statusLabel = {
  'awaiting_payment': 'Awaiting payment',
  'placed': 'Placed',
  'confirmed': 'Confirmed',
  'packed': 'Packed',
  'shipped': 'Shipped',
  'out_for_delivery': 'Out for delivery',
  'delivered': 'Delivered',
  'cancelled': 'Cancelled',
  'returned': 'Returned',
};

String statusText(String s) => tr(statusLabel[s] ?? s);

Color statusColor(String s) => switch (s) {
      'delivered' => A.ok,
      'cancelled' || 'returned' => A.rani,
      'awaiting_payment' => A.zariLight,
      _ => A.zari,
    };

class StatusPill extends StatelessWidget {
  final String status;
  const StatusPill(this.status, {super.key});
  @override
  Widget build(BuildContext context) {
    final c = statusColor(status);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(color: c.withValues(alpha: .12), border: Border.all(color: c.withValues(alpha: .5)), borderRadius: BorderRadius.circular(20)),
      child: Text(statusText(status), style: A.body(12, color: c, weight: FontWeight.w500)),
    );
  }
}

/// The currency an order was placed in, at the rate it was placed at.
Currency orderCurrency(AppState s, Map o) {
  final code = (o['currency'] ?? 'INR').toString();
  final known = s.site?.currencies.where((c) => c.code == code).firstOrNull;
  final rate = (o['fxRate'] as num?)?.toDouble() ?? known?.rate ?? 1;
  return Currency(code, known?.symbol ?? (code == 'INR' ? '₹' : '$code '), rate, known?.locale ?? 'en');
}

/// Bottom sheet to switch the app's language. Every screen redraws in place.
void showLanguagePicker(BuildContext context) {
  final s = Scope.read(context);
  showModalBottomSheet(
    context: context,
    useRootNavigator: true,
    backgroundColor: A.deep,
    shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
    builder: (c) => SafeArea(
      child: Column(mainAxisSize: MainAxisSize.min, children: [
        const SizedBox(height: 10),
        Container(width: 40, height: 4, decoration: BoxDecoration(color: A.line, borderRadius: BorderRadius.circular(2))),
        Padding(padding: const EdgeInsets.all(18), child: Text(tr('Choose your language'), style: A.display(26))),
        for (final e in languages.entries)
          ListTile(
            leading: Container(
              width: 40,
              height: 40,
              alignment: Alignment.center,
              decoration: BoxDecoration(shape: BoxShape.circle, border: Border.all(color: A.zari.withValues(alpha: .5))),
              child: Text(e.key.toUpperCase(), style: A.body(12.5, color: A.zari, weight: FontWeight.w500, spacing: 1)),
            ),
            title: Text(e.value, style: A.body(16)),
            trailing: s.language == e.key ? const Icon(Icons.check_circle, color: A.zari) : null,
            onTap: () {
              Navigator.pop(c);
              s.setLanguage(e.key);
              _rebuildAll(context);
            },
          ),
        const SizedBox(height: 10),
      ]),
    ),
  );
}

void _rebuildAll(BuildContext context) {
  void walk(Element e) {
    e.markNeedsBuild();
    e.visitChildren(walk);
  }

  final root = Navigator.of(context, rootNavigator: true).context as Element;
  root.markNeedsBuild();
  root.visitChildren(walk);
}

/// Small round "EN / NL / FR" button that opens the language picker.
class LanguageButton extends StatelessWidget {
  const LanguageButton({super.key});
  @override
  Widget build(BuildContext context) {
    final s = Scope.of(context);
    return GestureDetector(
      onTap: () => showLanguagePicker(context),
      child: Container(
        height: 34,
        padding: const EdgeInsets.symmetric(horizontal: 12),
        decoration: BoxDecoration(color: A.deep.withValues(alpha: .55), border: Border.all(color: A.zari.withValues(alpha: .5)), borderRadius: BorderRadius.circular(17)),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          const Icon(Icons.language, size: 16, color: A.zari),
          const SizedBox(width: 6),
          Text(s.language.toUpperCase(), style: A.body(12, color: A.ink, weight: FontWeight.w500, spacing: 1)),
        ]),
      ),
    );
  }
}

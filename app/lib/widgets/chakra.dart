import 'dart:math' as math;
import 'dart:ui' as ui;
import 'package:flutter/widgets.dart';
import '../theme.dart';

/// The Ambara mark: a gold chakra of 24 petals around a fine "A".
/// The same drawing makes the app icon (see test/make_icon_test.dart),
/// the launch image and the turning chakra on the splash screen.
class ChakraPainter extends CustomPainter {
  /// Paint the night-sky backdrop (for the icon).
  final bool backdrop;

  /// Draw the rings and petals, and the letter.
  final bool rings, letter;

  /// Turn of the rings, in radians. The letter stays upright.
  final double turn;

  /// Share of the canvas the mark fills (Android adaptive icons need room round the edge).
  final double scale;

  const ChakraPainter({this.backdrop = false, this.rings = true, this.letter = true, this.turn = 0, this.scale = 1});

  static const _gold = [A.zariLight, A.zari, Color(0xFFB08F4E)];

  @override
  void paint(Canvas canvas, Size s) {
    final o = s.center(Offset.zero);
    final full = Offset.zero & s;
    if (backdrop) {
      canvas.drawRect(full, Paint()..shader = ui.Gradient.linear(full.topLeft, full.bottomRight, const [Color(0xFF2A1838), Color(0xFF14122A), Color(0xFF0E0D1A)], const [0, .55, 1]));
      // A warm glow behind the chakra, like lamplight on silk.
      canvas.drawCircle(o, s.width * .5, Paint()..shader = ui.Gradient.radial(o, s.width * .5, [A.wine.withValues(alpha: .6), A.wine.withValues(alpha: 0)]));
      canvas.drawCircle(o, s.width * .2, Paint()..shader = ui.Gradient.radial(o, s.width * .2, [const Color(0xFFE8A33D).withValues(alpha: .22), const Color(0x00E8A33D)]));
    }
    final r = s.width / 2 * .84 * scale;
    final w = s.width / 1024; // stroke unit: 1 at 1024 px
    final rect = Rect.fromCircle(center: o, radius: r);
    Paint line(double width) => Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = width * w
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round
      ..shader = ui.Gradient.linear(rect.topLeft, rect.bottomRight, _gold, const [0, .5, 1]);

    if (rings) {
      canvas.save();
      canvas.translate(o.dx, o.dy);
      canvas.rotate(turn);
      canvas.translate(-o.dx, -o.dy);
      canvas.drawCircle(o, r, line(20));
      canvas.drawCircle(o, r * .93, line(7));
      // 24 petals, as in the chakra.
      for (var i = 0; i < 24; i++) {
        final a = i * math.pi / 12;
        Offset at(double ang, double f) => Offset(o.dx + math.cos(ang) * r * f, o.dy + math.sin(ang) * r * f);
        final p0 = at(a, .44), tip = at(a, .9);
        final path = Path()
          ..moveTo(p0.dx, p0.dy)
          ..quadraticBezierTo(at(a + .17, .7).dx, at(a + .17, .7).dy, tip.dx, tip.dy)
          ..quadraticBezierTo(at(a - .17, .7).dx, at(a - .17, .7).dy, p0.dx, p0.dy);
        canvas.drawPath(path, line(9));
      }
      // Beads between the petals.
      final bead = Paint()..shader = ui.Gradient.linear(rect.topLeft, rect.bottomRight, _gold, const [0, .5, 1]);
      for (var i = 0; i < 24; i++) {
        final a = i * math.pi / 12 + math.pi / 24;
        canvas.drawCircle(Offset(o.dx + math.cos(a) * r * .84, o.dy + math.sin(a) * r * .84), 11 * w * scale, bead);
      }
      canvas.drawCircle(o, r * .44, line(11));
      canvas.restore();
    }

    if (letter) {
      // A fine, tall "A" in the spirit of the Italiana wordmark, with the zari diamond.
      final h = r * .56, top = Offset(o.dx, o.dy - h * .62);
      final left = Offset(o.dx - h * .36, o.dy + h * .5), right = Offset(o.dx + h * .36, o.dy + h * .5);
      final a = Path()
        ..moveTo(left.dx, left.dy)
        ..lineTo(top.dx, top.dy)
        ..lineTo(right.dx, right.dy);
      canvas.drawPath(a, line(18));
      final barY = o.dy + h * .12;
      final dx = h * .36 * (barY - top.dy) / (left.dy - top.dy);
      canvas.drawLine(Offset(o.dx - dx, barY), Offset(o.dx + dx, barY), line(10));
      // Serifs
      for (final f in [left, right]) {
        canvas.drawLine(f.translate(-h * .08, 0), f.translate(h * .08, 0), line(10));
      }
      final d = h * .07;
      canvas.drawPath(
        Path()
          ..moveTo(o.dx, barY - d)
          ..lineTo(o.dx + d, barY)
          ..lineTo(o.dx, barY + d)
          ..lineTo(o.dx - d, barY)
          ..close(),
        Paint()..shader = ui.Gradient.linear(rect.topLeft, rect.bottomRight, _gold, const [0, .5, 1]),
      );
    }
  }

  @override
  bool shouldRepaint(ChakraPainter old) => old.turn != turn || old.backdrop != backdrop || old.scale != scale;
}

/// The chakra turning slowly while the letter stays still.
class TurningChakra extends StatefulWidget {
  final double size;
  final Duration period;
  const TurningChakra({super.key, this.size = 140, this.period = const Duration(seconds: 9)});
  @override
  State<TurningChakra> createState() => _TurningChakraState();
}

class _TurningChakraState extends State<TurningChakra> with SingleTickerProviderStateMixin {
  late final _c = AnimationController(vsync: this, duration: widget.period)..repeat();

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => RepaintBoundary(
        child: AnimatedBuilder(
          animation: _c,
          builder: (_, _) => CustomPaint(size: Size.square(widget.size), painter: ChakraPainter(turn: _c.value * 2 * math.pi)),
        ),
      );
}

import 'dart:async';
import 'dart:ui' as ui;
import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/scheduler.dart';
import 'package:material_ui/material_ui.dart';
import '../api.dart';

/// The website's liquid hero: photos ripple under your finger and change with a
/// gold-edged liquid wipe. Draws [fallback] until the shader and photos are ready,
/// or for good if the phone cannot run the shader.
class LiquidHero extends StatefulWidget {
  final List<String> slides;
  final List<double> focus;
  final Widget fallback;
  final ValueChanged<int>? onSlide;
  const LiquidHero({super.key, required this.slides, required this.focus, required this.fallback, this.onSlide});
  @override
  State<LiquidHero> createState() => _LiquidHeroState();
}

class _LiquidHeroState extends State<LiquidHero> with SingleTickerProviderStateMixin {
  static Future<ui.FragmentProgram>? _program;
  ui.FragmentShader? _shader;
  final List<ui.Image?> _imgs = [];
  late final Ticker _ticker;
  final _frame = ValueNotifier<int>(0);
  Duration _elapsed = Duration.zero;
  Timer? _next;

  int _cur = 0, _nxt = 1;
  double _pr = 0, _hv = 0, _hvT = 0;
  Offset _m = const Offset(.5, .5), _mT = const Offset(.5, .5);
  Duration? _wipeStart;

  bool get _ready => _shader != null && _imgs.length > _cur && _imgs[_cur] != null;

  @override
  void initState() {
    super.initState();
    _imgs.addAll(List.filled(widget.slides.length, null));
    _nxt = 1 % widget.slides.length;
    _ticker = createTicker(_tick);
    _load();
  }

  Future<void> _load() async {
    try {
      _program ??= ui.FragmentProgram.fromAsset('shaders/liquid.frag');
      final p = await _program!;
      if (!mounted) return;
      _shader = p.fragmentShader();
    } catch (_) {
      return; // no shader support: keep the plain photos
    }
    for (var i = 0; i < widget.slides.length; i++) {
      _image(i).then((img) {
        if (!mounted) return;
        setState(() => _imgs[i] = img);
        if (i == _cur && !_ticker.isActive) _ticker.start();
      }, onError: (_) {});
    }
    _next = Timer.periodic(const Duration(milliseconds: 6500), (_) {
      if (_imgs[_nxt] != null && _wipeStart == null) _wipeStart = _elapsed;
    });
  }

  Future<ui.Image> _image(int i) {
    final c = Completer<ui.Image>();
    final stream = CachedNetworkImageProvider(imageUrl(widget.slides[i], w: 1080, q: 85)).resolve(ImageConfiguration.empty);
    late final ImageStreamListener l;
    l = ImageStreamListener((info, _) {
      if (!c.isCompleted) c.complete(info.image);
      stream.removeListener(l);
    }, onError: (e, s) {
      if (!c.isCompleted) c.completeError(e, s);
      stream.removeListener(l);
    });
    stream.addListener(l);
    return c.future;
  }

  void _tick(Duration t) {
    _elapsed = t;
    _m = Offset.lerp(_m, _mT, .08)!;
    _hv += (_hvT - _hv) * .05;
    if (_wipeStart != null) {
      final x = ((t - _wipeStart!).inMilliseconds / 2200).clamp(0.0, 1.0);
      _pr = Curves.easeInOutCubic.transform(x);
      if (x >= 1) {
        _cur = _nxt;
        _nxt = (_nxt + 1) % widget.slides.length;
        _pr = 0;
        _wipeStart = null;
        widget.onSlide?.call(_cur);
      }
    }
    _frame.value++;
  }

  void _touch(Offset local, Size size, double strength) {
    _mT = Offset(local.dx / size.width, local.dy / size.height);
    _hvT = strength;
  }

  @override
  void dispose() {
    _ticker.dispose();
    _next?.cancel();
    _frame.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (!_ready) return widget.fallback;
    return LayoutBuilder(builder: (context, box) {
      final size = box.biggest;
      return Listener(
        behavior: HitTestBehavior.translucent,
        onPointerDown: (e) => _touch(e.localPosition, size, 1),
        onPointerMove: (e) => _touch(e.localPosition, size, 1),
        onPointerUp: (_) => _hvT = 0,
        onPointerCancel: (_) => _hvT = 0,
        child: RepaintBoundary(
          child: CustomPaint(
            size: size,
            painter: _LiquidPainter(this, repaint: _frame),
          ),
        ),
      );
    });
  }
}

class _LiquidPainter extends CustomPainter {
  final _LiquidHeroState s;
  _LiquidPainter(this.s, {required Listenable repaint}) : super(repaint: repaint);

  @override
  void paint(Canvas canvas, Size size) {
    final sh = s._shader!;
    final a = s._imgs[s._cur]!;
    final b = s._imgs[s._nxt] ?? a;
    var i = 0;
    void f(double v) => sh.setFloat(i++, v);
    f(size.width);
    f(size.height);
    f(s._m.dx);
    f(s._m.dy);
    f(s._pr);
    f(s._elapsed.inMicroseconds / 1e6);
    f(s._hv);
    f(s.widget.focus[s._cur % s.widget.focus.length]);
    f(s.widget.focus[s._nxt % s.widget.focus.length]);
    f(a.width.toDouble());
    f(a.height.toDouble());
    f(b.width.toDouble());
    f(b.height.toDouble());
    sh.setImageSampler(0, a);
    sh.setImageSampler(1, b);
    canvas.drawRect(Offset.zero & size, Paint()..shader = sh);
  }

  @override
  bool shouldRepaint(covariant _LiquidPainter old) => false;
}

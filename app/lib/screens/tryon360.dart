import 'dart:ui' as ui;
import 'package:material_ui/material_ui.dart';
import 'package:flutter/scheduler.dart';
import 'package:flutter/services.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:image_picker/image_picker.dart';
import 'package:share_plus/share_plus.dart';
import '../api.dart';
import '../i18n.dart';
import '../state.dart';
import '../theme.dart';
import '../tryon360.dart';
import '../widgets/ui.dart';

/// 360° try-on: your photo, a piece, and a view you can turn with a finger.
class TryOn360Screen extends StatefulWidget {
  final Product? product;
  const TryOn360Screen({super.key, this.product});
  @override
  State<TryOn360Screen> createState() => _TryOn360ScreenState();
}

enum _Step { start, place, render, view }

class _TryOn360ScreenState extends State<TryOn360Screen> with SingleTickerProviderStateMixin {
  late final AppState _s = Scope.read(context);
  late final TryOnEngine _engine = TryOnEngine.of(_s);
  late Product? _piece = widget.product ?? _pieces.firstOrNull;
  _Step _step = _Step.start;
  Uint8List? _photo;
  // Placing the piece
  Offset _pos = Offset.zero, _startPos = Offset.zero, _startFocal = Offset.zero;
  double _scale = 1, _startScale = 1;
  Size _stage = Size.zero;
  // Rendering and viewing
  double _progress = 0;
  List<TryOnFrame> _frames = [];
  double _angle = 0;
  bool _spin = true;
  late final Ticker _ticker = createTicker(_tick);
  Duration _last = Duration.zero;

  List<Product> get _pieces => _s.products.where((p) => !p.isPair).toList();

  @override
  void dispose() {
    _ticker.dispose();
    super.dispose();
  }

  void _tick(Duration t) {
    final dt = (t - _last).inMicroseconds / 1e6;
    _last = t;
    if (_spin && dt > 0 && dt < .2) setState(() => _angle = (_angle + dt * 60) % 360);
  }

  Future<void> _pick(ImageSource src) async {
    try {
      final f = await ImagePicker().pickImage(source: src, maxWidth: 1400, imageQuality: 88, preferredCameraDevice: CameraDevice.front);
      if (f == null) return;
      final b = await f.readAsBytes();
      HapticFeedback.lightImpact();
      setState(() {
        _photo = b;
        _pos = Offset.zero;
        _scale = 1;
        _step = _Step.place;
      });
    } on PlatformException {
      if (mounted) toast(context, src == ImageSource.camera ? tr('The camera is not available.') : tr('Could not open your photos.'), error: true);
    }
  }

  Future<void> _make() async {
    final piece = _piece, photo = _photo;
    if (piece == null || photo == null || _stage == Size.zero) return;
    final w = _stage.width * .62 * _scale;
    final place = Placement(cx: (_stage.width / 2 + _pos.dx) / _stage.width, cy: (_stage.height / 2 + _pos.dy) / _stage.height, width: w / _stage.width);
    setState(() {
      _step = _Step.render;
      _progress = 0;
    });
    try {
      final frames = await _engine.render(photo, piece, place, progress: (p) {
        if (mounted) setState(() => _progress = p);
      });
      if (!mounted) return;
      HapticFeedback.mediumImpact();
      setState(() {
        _frames = frames;
        _angle = 0;
        _spin = true;
        _step = _Step.view;
      });
      _last = Duration.zero;
      if (!_ticker.isActive) _ticker.start();
    } on ApiError catch (e) {
      if (!mounted) return;
      toast(context, e.message, error: true);
      setState(() => _step = _Step.place);
    }
  }

  TryOnFrame get _frame {
    // The frame nearest the current angle.
    var best = _frames.first;
    for (final f in _frames) {
      final d = ((f.angle - _angle + 540) % 360 - 180).abs();
      if (d < ((best.angle - _angle + 540) % 360 - 180).abs()) best = f;
    }
    return best;
  }

  Future<void> _share(BuildContext btn) async {
    final f = _frame;
    final box = btn.findRenderObject() as RenderBox?;
    final origin = box == null ? null : box.localToGlobal(Offset.zero) & box.size;
    final text = tr('What do you think of {name}?', {'name': _piece!.name});
    if (f.image == null) {
      await SharePlus.instance.share(ShareParams(text: '$text\n${productLink(_piece!)}', sharePositionOrigin: origin));
      return;
    }
    final png = await f.image!.toByteData(format: ui.ImageByteFormat.png);
    if (png == null) return;
    await SharePlus.instance.share(ShareParams(
      files: [XFile.fromData(png.buffer.asUint8List(), mimeType: 'image/png', name: 'ambara-360.png')],
      text: text,
      sharePositionOrigin: origin,
    ));
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(tr('360° try-on'), style: A.display(24)),
        actions: [if (_engine.preview) const Padding(padding: EdgeInsets.only(right: 14), child: Center(child: _PreviewBadge()))],
      ),
      body: AnimatedSwitcher(
        duration: const Duration(milliseconds: 350),
        child: switch (_step) {
          _Step.start => _start(),
          _Step.place => _place(),
          _Step.render => _rendering(),
          _Step.view => _view(),
        },
      ),
    );
  }

  Widget _piecePicker() => SizedBox(
        height: 116,
        child: ListView.separated(
          scrollDirection: Axis.horizontal,
          itemCount: _pieces.length,
          separatorBuilder: (_, _) => const SizedBox(width: 8),
          itemBuilder: (_, i) {
            final p = _pieces[i];
            final on = p.id == _piece?.id;
            return GestureDetector(
              onTap: () {
                HapticFeedback.selectionClick();
                setState(() => _piece = p);
              },
              child: Semantics(
                label: p.name,
                selected: on,
                button: true,
                child: AnimatedContainer(
                  duration: const Duration(milliseconds: 200),
                  width: 86,
                  decoration: BoxDecoration(borderRadius: BorderRadius.circular(4), border: Border.all(color: on ? A.zari : Colors.transparent, width: 2.5)),
                  child: ClipRRect(borderRadius: BorderRadius.circular(2), child: Photo(p.image, w: 256)),
                ),
              ),
            );
          },
        ),
      );

  Widget _start() => ListView(key: const ValueKey('start'), padding: const EdgeInsets.fromLTRB(20, 4, 20, 130), children: [
        Text(tr('Turn around in it'), style: A.display(36)).reveal(),
        const SizedBox(height: 8),
        Text(tr('Choose a piece and a full-length photo of yourself. You place the piece, and we make a view you can turn all the way round.'), style: A.body(14.5, color: A.mut)).reveal(i: 1),
        if (_engine.preview) ...[
          const SizedBox(height: 14),
          Panel(
            padding: const EdgeInsets.all(14),
            child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              const Icon(Icons.science_outlined, color: A.zari, size: 20),
              const SizedBox(width: 12),
              Expanded(child: Text(tr('This is a preview. It turns your photo with the piece on top, made on your phone. A realistic 360° fitting comes when our try-on service is switched on.'), style: A.body(13, color: A.mut))),
            ]),
          ).reveal(i: 2),
        ],
        const SizedBox(height: 20),
        Eyebrow(tr('The piece')),
        const SizedBox(height: 10),
        _piecePicker(),
        if (_piece != null) Padding(padding: const EdgeInsets.only(top: 8), child: Text(_piece!.name, style: A.body(14, color: A.zari))),
        const SizedBox(height: 22),
        Eyebrow(tr('Your photo')),
        const SizedBox(height: 10),
        Row(children: [
          Expanded(child: Btn(tr('Camera'), icon: Icons.photo_camera_outlined, onTap: _piece == null ? null : () => _pick(ImageSource.camera))),
          const SizedBox(width: 12),
          Expanded(child: Btn(tr('Photos'), icon: Icons.photo_library_outlined, style: BtnStyle.line, onTap: _piece == null ? null : () => _pick(ImageSource.gallery))),
        ]),
        const SizedBox(height: 14),
        Text(tr('Stand straight, arms a little away from your body, in good light. Your photo stays on your phone.'), style: A.body(12, color: A.mut), textAlign: TextAlign.center),
      ]);

  Widget _place() => Column(key: const ValueKey('place'), children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(20, 0, 20, 10),
          child: Text(tr('Drag and pinch the piece so it sits on you.'), style: A.body(13.5, color: A.mut)),
        ),
        Expanded(
          child: Center(
            child: AspectRatio(
              aspectRatio: 4 / 5,
              child: LayoutBuilder(builder: (context, c) {
                _stage = c.biggest;
                final w = c.maxWidth * .62;
                return GestureDetector(
                  onScaleStart: (d) {
                    _startPos = _pos;
                    _startFocal = d.focalPoint;
                    _startScale = _scale;
                  },
                  onScaleUpdate: (d) => setState(() {
                    _pos = _startPos + (d.focalPoint - _startFocal);
                    _scale = (_startScale * d.scale).clamp(.3, 2.5);
                  }),
                  child: ClipRect(
                    child: Stack(fit: StackFit.expand, children: [
                      Image.memory(_photo!, fit: BoxFit.cover),
                      Center(
                        child: Transform.translate(
                          offset: _pos,
                          child: Transform.scale(
                            scale: _scale,
                            child: Opacity(
                              opacity: .85,
                              child: Container(
                                width: w,
                                height: w * 1.25,
                                decoration: BoxDecoration(border: Border.all(color: A.zari.withValues(alpha: .7)), borderRadius: BorderRadius.circular(4)),
                                child: ClipRRect(borderRadius: BorderRadius.circular(4), child: Photo(_piece!.image, w: 640)),
                              ),
                            ),
                          ),
                        ),
                      ),
                    ]),
                  ),
                );
              }),
            ),
          ),
        ),
        Container(
          color: A.deep,
          padding: EdgeInsets.fromLTRB(20, 12, 20, 14 + MediaQuery.paddingOf(context).bottom),
          child: Row(children: [
            Expanded(child: Btn(tr('New photo'), style: BtnStyle.line, icon: Icons.photo_library_outlined, onTap: () => _pick(ImageSource.gallery))),
            const SizedBox(width: 12),
            Expanded(child: Btn(tr('Make 360° view'), icon: Icons.threesixty, onTap: _make)),
          ]),
        ),
      ]);

  Widget _rendering() => Center(
        key: const ValueKey('render'),
        child: Padding(
          padding: const EdgeInsets.all(32),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            Stack(alignment: Alignment.center, children: [
              const Mandala(size: 170, opacity: .35).animate(onPlay: (c) => c.repeat()).rotate(duration: 6.seconds),
              const Icon(Icons.threesixty, color: A.zari, size: 40),
            ]),
            const SizedBox(height: 22),
            Text(tr('Turning you around…'), style: A.display(28)),
            const SizedBox(height: 14),
            SizedBox(
              width: 220,
              child: ClipRRect(
                borderRadius: BorderRadius.circular(2),
                child: LinearProgressIndicator(value: _progress, color: A.zari, backgroundColor: A.line, minHeight: 3),
              ),
            ),
          ]),
        ),
      );

  Widget _view() {
    final f = _frame;
    return Column(key: const ValueKey('view'), children: [
      Expanded(
        child: GestureDetector(
          onHorizontalDragStart: (_) => setState(() => _spin = false),
          onHorizontalDragUpdate: (d) {
            final before = _frame;
            setState(() => _angle = (_angle - d.delta.dx * .9) % 360);
            if (!identical(before, _frame)) HapticFeedback.selectionClick();
          },
          child: Semantics(
            label: tr('Turned {deg} degrees. Swipe to turn.', {'deg': f.angle.round()}),
            child: Stack(fit: StackFit.expand, children: [
              Container(color: A.night),
              Center(
                child: AspectRatio(
                  aspectRatio: 4 / 5,
                  child: f.image != null ? RawImage(image: f.image, fit: BoxFit.contain) : Image(image: f.provider!, fit: BoxFit.contain, gaplessPlayback: true),
                ),
              ),
              Positioned(left: 16, bottom: 16, child: _Dial(_angle)),
              Positioned(
                right: 16,
                bottom: 16,
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                  color: A.night.withValues(alpha: .75),
                  child: Text('AMBARA · ${_piece!.name}', style: A.body(10.5, color: A.zari, spacing: .8)),
                ),
              ),
              if (!_spin)
                Positioned(
                  top: 14,
                  left: 0,
                  right: 0,
                  child: Center(child: Text(tr('Swipe to turn'), style: A.body(12, color: A.mut))).animate().fadeIn(),
                ),
            ]),
          ),
        ),
      ),
      Container(
        color: A.deep,
        padding: EdgeInsets.fromLTRB(20, 12, 20, 14 + MediaQuery.paddingOf(context).bottom),
        child: Column(children: [
          if (_engine.preview)
            Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: Text(tr('Preview: your photo turned with the piece on top, not a real fitting.'), style: A.body(12, color: A.mut), textAlign: TextAlign.center),
            ),
          Row(children: [
            IconButton(
              tooltip: _spin ? tr('Stop turning') : tr('Turn by itself'),
              onPressed: () => setState(() => _spin = !_spin),
              icon: Icon(_spin ? Icons.pause_circle_outline : Icons.play_circle_outline, color: A.zari, size: 30),
            ),
            const SizedBox(width: 6),
            Expanded(child: Btn(tr('Another piece'), style: BtnStyle.line, onTap: () => setState(() => _step = _Step.start))),
            const SizedBox(width: 10),
            Expanded(child: Builder(builder: (b) => Btn(tr('Ask family'), icon: Icons.ios_share, onTap: () => _share(b)))),
          ]),
        ]),
      ).animate().moveY(begin: 80, end: 0, duration: 450.ms, curve: A.ease),
    ]);
  }
}

class _PreviewBadge extends StatelessWidget {
  const _PreviewBadge();
  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
        decoration: BoxDecoration(borderRadius: BorderRadius.circular(20), border: Border.all(color: A.zari.withValues(alpha: .7))),
        child: Text(tr('Preview').toUpperCase(), style: A.body(10.5, color: A.zari, weight: FontWeight.w600, spacing: 1.2)),
      );
}

/// A small compass showing which way you face.
class _Dial extends StatelessWidget {
  final double angle;
  const _Dial(this.angle);
  @override
  Widget build(BuildContext context) => Container(
        width: 54,
        height: 54,
        decoration: BoxDecoration(shape: BoxShape.circle, color: A.night.withValues(alpha: .7), border: Border.all(color: A.zari.withValues(alpha: .5))),
        child: Stack(alignment: Alignment.center, children: [
          Transform.rotate(angle: angle * 3.14159 / 180, child: const Align(alignment: Alignment.topCenter, child: Padding(padding: EdgeInsets.only(top: 4), child: Icon(Icons.circle, size: 8, color: A.zari)))),
          Text('${angle.round()}°', style: A.body(11, color: A.ink)),
        ]),
      );
}

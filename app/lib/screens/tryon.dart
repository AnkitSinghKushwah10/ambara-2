import 'dart:ui' as ui;
import 'package:material_ui/material_ui.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:image_picker/image_picker.dart';
import 'package:share_plus/share_plus.dart';
import '../api.dart';
import '../i18n.dart';
import '../theme.dart';
import '../widgets/ui.dart';

/// Try-on preview: lay the piece over your own photo, move and size it with
/// your fingers, and send the picture to family. A preview, not a fitting.
class TryOnScreen extends StatefulWidget {
  final Product product;
  const TryOnScreen(this.product, {super.key});
  @override
  State<TryOnScreen> createState() => _TryOnScreenState();
}

class _TryOnScreenState extends State<TryOnScreen> {
  final _shot = GlobalKey();
  Uint8List? _me;
  Offset _pos = Offset.zero;
  double _scale = 1, _rot = 0, _opacity = .85;
  Offset _startPos = Offset.zero, _startFocal = Offset.zero;
  double _startScale = 1, _startRot = 0;

  Future<void> _pick(ImageSource src) async {
    try {
      final f = await ImagePicker().pickImage(source: src, maxWidth: 1400, imageQuality: 88, preferredCameraDevice: CameraDevice.front);
      if (f == null) return;
      final b = await f.readAsBytes();
      HapticFeedback.lightImpact();
      setState(() {
        _me = b;
        _pos = Offset.zero;
        _scale = 1;
        _rot = 0;
      });
    } on PlatformException {
      if (mounted) toast(context, src == ImageSource.camera ? tr('The camera is not available.') : tr('Could not open your photos.'), error: true);
    }
  }

  Future<void> _share(BuildContext btn) async {
    final box = btn.findRenderObject() as RenderBox?;
    final ro = _shot.currentContext?.findRenderObject() as RenderRepaintBoundary?;
    if (ro == null) return;
    final img = await ro.toImage(pixelRatio: 2);
    final png = await img.toByteData(format: ui.ImageByteFormat.png);
    if (png == null) return;
    await SharePlus.instance.share(ShareParams(
      files: [XFile.fromData(png.buffer.asUint8List(), mimeType: 'image/png', name: 'ambara-preview.png')],
      text: tr('What do you think of {name}?', {'name': widget.product.name}),
      sharePositionOrigin: box == null ? null : box.localToGlobal(Offset.zero) & box.size,
    ));
  }

  @override
  Widget build(BuildContext context) {
    final p = widget.product;
    return Scaffold(
      appBar: AppBar(title: Text(tr('Try-on preview'), style: A.display(24))),
      body: _me == null ? _intro(p) : _studio(p),
    );
  }

  Widget _intro(Product p) => ListView(padding: const EdgeInsets.fromLTRB(20, 4, 20, 130), children: [
        Text(p.name, style: A.body(13, color: A.zari)),
        Text(tr('See it with you in the picture'), style: A.display(34)).reveal(),
        const SizedBox(height: 8),
        Text(tr('Choose a full-length photo of yourself. We place the piece on top, and you move and size it with two fingers.'), style: A.body(14.5, color: A.mut)).reveal(i: 1),
        const SizedBox(height: 20),
        ClipRRect(borderRadius: BorderRadius.circular(4), child: AspectRatio(aspectRatio: 4 / 5, child: Photo(p.image, w: 828))).reveal(i: 2),
        const SizedBox(height: 20),
        Row(children: [
          Expanded(child: Btn(tr('Camera'), icon: Icons.photo_camera_outlined, onTap: () => _pick(ImageSource.camera))),
          const SizedBox(width: 12),
          Expanded(child: Btn(tr('Photos'), icon: Icons.photo_library_outlined, style: BtnStyle.line, onTap: () => _pick(ImageSource.gallery))),
        ]),
        const SizedBox(height: 16),
        Text(tr('This is a simple preview to judge colour and proportion. Your photo stays on your phone.'), style: A.body(12, color: A.mut), textAlign: TextAlign.center),
      ]);

  Widget _studio(Product p) => Column(children: [
        Expanded(
          child: LayoutBuilder(builder: (context, c) {
            final w = c.maxWidth * .62;
            return GestureDetector(
              onScaleStart: (d) {
                _startPos = _pos;
                _startFocal = d.focalPoint;
                _startScale = _scale;
                _startRot = _rot;
              },
              onScaleUpdate: (d) => setState(() {
                _pos = _startPos + (d.focalPoint - _startFocal);
                _scale = (_startScale * d.scale).clamp(.3, 3.0);
                _rot = _startRot + d.rotation;
              }),
              child: RepaintBoundary(
                key: _shot,
                child: Stack(fit: StackFit.expand, children: [
                  Container(color: Colors.black, child: Image.memory(_me!, fit: BoxFit.contain)),
                  Center(
                    child: Transform.translate(
                      offset: _pos,
                      child: Transform.rotate(
                        angle: _rot,
                        child: Transform.scale(
                          scale: _scale,
                          child: Opacity(
                            opacity: _opacity,
                            child: Container(
                              width: w,
                              height: w * 1.25,
                              decoration: BoxDecoration(border: Border.all(color: A.zari.withValues(alpha: .7)), borderRadius: BorderRadius.circular(3)),
                              child: ClipRRect(borderRadius: BorderRadius.circular(3), child: Photo(p.image, w: 828)),
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
                  Positioned(
                    left: 12,
                    bottom: 12,
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                      color: A.night.withValues(alpha: .75),
                      child: Text('AMBARA · ${p.name}', style: A.body(10.5, color: A.zari, spacing: .8)),
                    ),
                  ),
                ]),
              ),
            );
          }),
        ),
        Container(
          color: A.deep,
          padding: EdgeInsets.fromLTRB(20, 10, 20, 14 + MediaQuery.paddingOf(context).bottom),
          child: Column(children: [
            Row(children: [
              const Icon(Icons.opacity, color: A.mut, size: 18),
              Expanded(
                child: Slider(
                  value: _opacity,
                  min: .3,
                  max: 1,
                  activeColor: A.zari,
                  label: tr('See-through'),
                  onChanged: (v) => setState(() => _opacity = v),
                ),
              ),
              IconButton(
                tooltip: tr('Reset'),
                icon: const Icon(Icons.center_focus_strong_outlined, color: A.ink),
                onPressed: () => setState(() {
                  _pos = Offset.zero;
                  _scale = 1;
                  _rot = 0;
                }),
              ),
            ]),
            Text(tr('Drag to move, pinch to size, twist to turn.'), style: A.body(12, color: A.mut)),
            const SizedBox(height: 10),
            Row(children: [
              Expanded(child: Btn(tr('New photo'), style: BtnStyle.line, icon: Icons.photo_library_outlined, onTap: () => _pick(ImageSource.gallery))),
              const SizedBox(width: 12),
              Expanded(child: Builder(builder: (b) => Btn(tr('Ask family'), icon: Icons.ios_share, onTap: () => _share(b)))),
            ]),
          ]),
        ).animate().moveY(begin: 80, end: 0, duration: 450.ms, curve: A.ease),
      ]);
}

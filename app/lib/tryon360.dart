/// 360° try-on engines.
///
/// The viewer asks an engine for pictures of you in a piece, one per angle.
/// Two engines ship:
///  * [PreviewTryOn] runs on the phone. It turns your photo with the piece on
///    top, to show how the viewer works. It does not dress you.
///  * [ServerTryOn] asks the shop's API (`POST /api/tryon/360`), which passes
///    the photo to a generative try-on service. The app picks it by itself when
///    the server says one is switched on (`features.tryOn360` in `/api/site`).
library;

import 'dart:convert';
import 'dart:math' as math;
import 'dart:typed_data';
import 'dart:ui' as ui;
import 'package:flutter/painting.dart';
import 'package:http/http.dart' as http;
import 'api.dart';
import 'state.dart';

/// Where the piece sits on the photo, as shares of the photo's width and height.
class Placement {
  final double cx, cy, width;
  const Placement({this.cx = .5, this.cy = .5, this.width = .62});
}

/// One angle of the turn. Either a picture made on the phone, or one from the server.
class TryOnFrame {
  final double angle;
  final ui.Image? image;
  final ImageProvider? provider;
  const TryOnFrame(this.angle, {this.image, this.provider});
}

abstract class TryOnEngine {
  /// True when the pictures are a preview, not a real fitting.
  bool get preview;

  Future<List<TryOnFrame>> render(Uint8List photo, Product piece, Placement place, {void Function(double)? progress});

  static TryOnEngine of(AppState s) => s.site?.tryOn360 == true ? ServerTryOn(s.api) : PreviewTryOn();
}

class ServerTryOn implements TryOnEngine {
  final Api api;
  ServerTryOn(this.api);
  @override
  bool get preview => false;

  @override
  Future<List<TryOnFrame>> render(Uint8List photo, Product piece, Placement place, {void Function(double)? progress}) async {
    progress?.call(.1);
    final r = await api.call('/tryon/360', method: 'POST', body: {'image': base64Encode(photo), 'productId': piece.id});
    progress?.call(1);
    return [
      for (final f in r['frames'] as List)
        TryOnFrame(
          (f['angle'] as num).toDouble(),
          provider: f['url'] != null ? NetworkImage(f['url']) : MemoryImage(base64Decode(f['image'])) as ImageProvider,
        ),
    ];
  }
}

class PreviewTryOn implements TryOnEngine {
  static const steps = 16;
  static const size = Size(600, 750);
  @override
  bool get preview => true;

  static Future<ui.Image> _decode(Uint8List b, {int? width}) async {
    final codec = await ui.instantiateImageCodec(b, targetWidth: width);
    return (await codec.getNextFrame()).image;
  }

  static Rect _cover(Size src, Rect dst) {
    final s = math.max(dst.width / src.width, dst.height / src.height);
    final w = dst.width / s, h = dst.height / s;
    return Rect.fromLTWH((src.width - w) / 2, (src.height - h) / 2, w, h);
  }

  @override
  Future<List<TryOnFrame>> render(Uint8List photo, Product piece, Placement place, {void Function(double)? progress}) async {
    final me = await _decode(photo, width: 900);
    final res = await http.get(Uri.parse(imageUrl(piece.image, w: 640))).timeout(const Duration(seconds: 20));
    if (res.statusCode != 200) throw ApiError('We could not load the piece. Check your connection and try again.');
    final garment = await _decode(res.bodyBytes);
    progress?.call(.15);

    // 1. You with the piece on top, facing front.
    final full = Offset.zero & size;
    final rec = ui.PictureRecorder();
    final c = Canvas(rec, full);
    final meSize = Size(me.width.toDouble(), me.height.toDouble());
    c.drawImageRect(me, _cover(meSize, full), full, Paint()..filterQuality = FilterQuality.medium);
    final gw = size.width * place.width, gh = gw * 1.25;
    final gRect = Rect.fromCenter(center: Offset(size.width * place.cx, size.height * place.cy), width: gw, height: gh);
    c.drawRRect(RRect.fromRectAndRadius(gRect.inflate(1.5), const Radius.circular(4)), Paint()..color = const Color(0xB3C8A96A)..style = PaintingStyle.stroke);
    c.saveLayer(gRect, Paint()..color = const Color(0xE6FFFFFF));
    c.clipRRect(RRect.fromRectAndRadius(gRect, const Radius.circular(4)));
    c.drawImageRect(garment, _cover(Size(garment.width.toDouble(), garment.height.toDouble()), gRect), gRect, Paint()..filterQuality = FilterQuality.medium);
    c.restore();
    final base = await rec.endRecording().toImage(size.width.toInt(), size.height.toInt());
    progress?.call(.3);

    // 2. Turn it: narrow and shade it with the angle, mirrored for the back.
    final frames = <TryOnFrame>[];
    for (var i = 0; i < steps; i++) {
      final deg = i * 360 / steps;
      final rad = deg * math.pi / 180;
      final cos = math.cos(rad);
      final back = cos < 0;
      final squeeze = .28 + .72 * cos.abs();
      final r = ui.PictureRecorder();
      final k = Canvas(r, full);
      k.drawRect(full, Paint()..shader = ui.Gradient.radial(full.center.translate(0, -60), size.height * .75, const [Color(0xFF2A2350), Color(0xFF0E0D1A)]));
      k.drawOval(Rect.fromCenter(center: Offset(size.width / 2, size.height * .965), width: size.width * squeeze * .9, height: 26), Paint()..color = const Color(0x66000000)..maskFilter = const MaskFilter.blur(BlurStyle.normal, 12));
      k.save();
      k.translate(size.width / 2, 0);
      k.scale(squeeze * (back ? -1 : 1) * .94, .94);
      k.translate(-size.width / 2, size.height * .03);
      final shade = (1 - cos.abs()) * .55 + (back ? .25 : 0);
      k.drawImage(base, Offset.zero, Paint()..filterQuality = FilterQuality.medium..colorFilter = ColorFilter.mode(Color.fromRGBO(10, 8, 24, shade.clamp(0, .7)), BlendMode.srcATop));
      // Light from one side as it turns.
      final lit = math.sin(rad);
      k.drawRect(
        full,
        Paint()
          ..blendMode = BlendMode.srcATop
          ..shader = ui.Gradient.linear(Offset.zero, Offset(size.width, 0), [
            Color.fromRGBO(0, 0, 0, (lit > 0 ? lit : 0) * .45),
            const Color(0x00000000),
            Color.fromRGBO(0, 0, 0, (lit < 0 ? -lit : 0) * .45),
          ], const [0, .5, 1]),
      );
      k.restore();
      frames.add(TryOnFrame(deg, image: await r.endRecording().toImage(size.width.toInt(), size.height.toInt())));
      progress?.call(.3 + .7 * (i + 1) / steps);
      await Future<void>.delayed(Duration.zero);
    }
    return frames;
  }
}

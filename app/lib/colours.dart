import 'dart:math' as math;
import 'dart:typed_data';
import 'dart:ui' as ui;
import 'package:http/http.dart' as http;
import 'package:material_ui/material_ui.dart';
import 'api.dart';
import 'state.dart';

/// Colour matching that runs on the phone: no photo leaves the device.
class Colours {
  /// The main colour of a picture: looks at the middle of the frame (where the
  /// outfit usually is), groups pixels by hue and averages the biggest group.
  static Future<Color?> dominant(Uint8List bytes) async {
    try {
      final codec = await ui.instantiateImageCodec(bytes, targetWidth: 48);
      final img = (await codec.getNextFrame()).image;
      final data = await img.toByteData(format: ui.ImageByteFormat.rawRgba);
      if (data == null) return null;
      final w = img.width, h = img.height;
      final buckets = List.generate(14, (_) => [0.0, 0.0, 0.0, 0.0]); // r, g, b, weight
      for (var y = (h * .2).round(); y < (h * .85).round(); y++) {
        for (var x = (w * .25).round(); x < (w * .75).round(); x++) {
          final i = (y * w + x) * 4;
          final c = Color.fromARGB(255, data.getUint8(i), data.getUint8(i + 1), data.getUint8(i + 2));
          final hsv = HSVColor.fromColor(c);
          // Greys, whites and blacks go in their own bucket with a low weight,
          // so a dark background does not win over a coloured outfit.
          final grey = hsv.saturation < .18 || hsv.value < .16;
          final b = grey ? 12 + (hsv.value > .6 ? 1 : 0) : (hsv.hue / 30).floor() % 12;
          final wgt = grey ? .35 : .4 + hsv.saturation * hsv.value;
          buckets[b][0] += c.r * wgt;
          buckets[b][1] += c.g * wgt;
          buckets[b][2] += c.b * wgt;
          buckets[b][3] += wgt;
        }
      }
      final best = buckets.reduce((a, b) => a[3] >= b[3] ? a : b);
      if (best[3] == 0) return null;
      return Color.from(alpha: 1, red: best[0] / best[3], green: best[1] / best[3], blue: best[2] / best[3]);
    } catch (_) {
      return null;
    }
  }

  /// 0 is the same colour, 1 is very different.
  static double distance(Color a, Color b) {
    final x = HSVColor.fromColor(a), y = HSVColor.fromColor(b);
    final greyA = x.saturation < .18, greyB = y.saturation < .18;
    if (greyA || greyB) {
      if (greyA && greyB) return (x.value - y.value).abs() * .6;
      return .55 + (x.value - y.value).abs() * .3;
    }
    var dh = (x.hue - y.hue).abs();
    if (dh > 180) dh = 360 - dh;
    return math.min(1, dh / 90 * .75 + (x.saturation - y.saturation).abs() * .15 + (x.value - y.value).abs() * .2);
  }

  /// A plain colour name, in English (shown through tr()).
  static String name(Color c) {
    final h = HSVColor.fromColor(c);
    if (h.value < .18) return 'Black';
    if (h.saturation < .15) return h.value > .75 ? 'Ivory' : 'Grey';
    final hue = h.hue;
    if (hue < 12 || hue >= 340) return h.value < .45 ? 'Maroon' : 'Red';
    if (hue < 40) return h.value < .5 ? 'Brown' : 'Orange';
    if (hue < 65) return 'Gold';
    if (hue < 160) return 'Green';
    if (hue < 200) return 'Teal';
    if (hue < 255) return 'Blue';
    if (hue < 290) return 'Purple';
    return 'Pink';
  }

  static final _mem = <String, Color?>{};

  /// The main colour of each product photo, worked out once and kept on the phone.
  static Future<Map<String, Color>> forProducts(AppState s, {void Function(int done, int all)? progress}) async {
    final out = <String, Color>{};
    final todo = s.products;
    var done = 0;
    await Future.wait([
      for (final p in todo)
        () async {
          final key = 'col:${p.id}:${p.image}';
          var c = _mem[key];
          if (c == null) {
            final saved = s.cached(key);
            if (saved != null) {
              c = Color(int.parse(saved));
            } else {
              try {
                final r = await http.get(Uri.parse(imageUrl(p.image, w: 64))).timeout(const Duration(seconds: 15));
                if (r.statusCode == 200) c = await dominant(r.bodyBytes);
                if (c != null) s.cache(key, '${c.toARGB32()}');
              } catch (_) {}
            }
            _mem[key] = c;
          }
          if (c != null) out[p.id] = c;
          progress?.call(++done, todo.length);
        }(),
    ]);
    return out;
  }
}

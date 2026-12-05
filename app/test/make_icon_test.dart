// Draws the app icon and launch images from lib/widgets/chakra.dart.
// Run:  flutter test test/make_icon_test.dart --dart-define=MAKE_ICONS=true
// then: sh tool/icons.sh   (resizes them into the iOS and Android folders)
import 'dart:io';
import 'dart:ui' as ui;
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ambara/widgets/chakra.dart';

Future<void> _save(String path, int px, ChakraPainter painter) async {
  final rec = ui.PictureRecorder();
  painter.paint(Canvas(rec), Size.square(px.toDouble()));
  final img = await rec.endRecording().toImage(px, px);
  final png = await img.toByteData(format: ui.ImageByteFormat.png);
  File(path)
    ..createSync(recursive: true)
    ..writeAsBytesSync(png!.buffer.asUint8List());
}

void main() {
  test('make icons', () async {
    if (!const bool.fromEnvironment('MAKE_ICONS')) return;
    const dir = 'tool/icon';
    await _save('$dir/icon.png', 1024, const ChakraPainter(backdrop: true));
    // Android adaptive icon: the mark inside the safe circle, and the backdrop on its own.
    await _save('$dir/foreground.png', 1024, const ChakraPainter(scale: .62));
    await _save('$dir/background.png', 1024, const ChakraPainter(backdrop: true, rings: false, letter: false));
    // Web app (Add to Home Screen): a maskable icon keeps the mark inside the safe circle.
    await _save('$dir/maskable.png', 1024, const ChakraPainter(backdrop: true, scale: .76));
    // Launch image: the mark alone, on the launch screen's night colour.
    await _save('$dir/launch.png', 600, const ChakraPainter());
  });
}

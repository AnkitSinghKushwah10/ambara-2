import 'package:flutter_test/flutter_test.dart';
import 'package:ambara/api.dart';

void main() {
  test('photos in /img go through the image optimiser', () {
    expect(imageUrl('img/ai/s1.jpg', w: 640), contains('/_next/image?url=%2Fimg%2Fai%2Fs1.jpg&w=640'));
    expect(imageUrl('uploads/x.jpg'), endsWith('/uploads/x.jpg'));
  });
}

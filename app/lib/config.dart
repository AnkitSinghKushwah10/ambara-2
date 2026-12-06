import 'package:flutter/foundation.dart' show kIsWeb, defaultTargetPlatform, TargetPlatform;

/// Where the shop lives. The app talks to the same API as the website:
/// `<base>/api/...` for data and `<base>/img/...` for photos.
///
/// Local (Docker on this Mac): iOS simulator uses localhost, the Android
/// emulator reaches the Mac at 10.0.2.2. For a real build pass the live site:
///   flutter build apk --dart-define=BASE_URL=https://your-site.example
/// The web build is served by the shop itself (at /app), so it uses the
/// address it was opened from.
class Config {
  static const _fromBuild = String.fromEnvironment('BASE_URL');

  static String get baseUrl {
    if (_fromBuild.isNotEmpty) return _fromBuild.replaceAll(RegExp(r'/$'), '');
    if (kIsWeb) return Uri.base.origin;
    return defaultTargetPlatform == TargetPlatform.android ? 'http://10.0.2.2:8080' : 'http://localhost:8080';
  }
}

import 'dart:io' show Platform;
import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart' show kIsWeb;
import 'api.dart';

/// Firebase push: order updates reach the phone even when the app is closed.
///
/// The Firebase settings come from google-services.json at build time
/// (CI turns it into --dart-define values). Without them, push stays off and
/// the app still shows updates while it is open.
class Push {
  static const _apiKey = String.fromEnvironment('FIREBASE_API_KEY');
  static const _appId = String.fromEnvironment('FIREBASE_APP_ID');
  static const _sender = String.fromEnvironment('FIREBASE_SENDER_ID');
  static const _project = String.fromEnvironment('FIREBASE_PROJECT_ID');
  static bool get configured => _apiKey != '' && _appId != '' && _sender != '' && _project != '';

  static bool _ready = false;
  static String? token;

  static Future<bool> _init() async {
    if (_ready) return true;
    if (kIsWeb || !Platform.isAndroid || !configured) return false;
    try {
      if (Firebase.apps.isEmpty) {
        await Firebase.initializeApp(
          options: const FirebaseOptions(apiKey: _apiKey, appId: _appId, messagingSenderId: _sender, projectId: _project),
        );
      }
      _ready = true;
    } catch (_) {}
    return _ready;
  }

  /// After sign-in: tell the shop which phone to send this customer's updates to.
  static Future<void> register(Api api) async {
    if (!await _init()) return;
    try {
      final m = FirebaseMessaging.instance;
      await m.requestPermission();
      token = await m.getToken();
      if (token != null) await api.call('/devices', method: 'POST', body: {'token': token, 'platform': 'android'});
      m.onTokenRefresh.listen((t) async {
        token = t;
        try {
          await api.call('/devices', method: 'POST', body: {'token': t, 'platform': 'android'});
        } catch (_) {}
      });
    } catch (_) {}
  }

  /// On sign-out: stop sending this customer's updates to this phone.
  static Future<void> unregister(Api api) async {
    final t = token;
    if (t == null) return;
    try {
      await api.call('/devices', method: 'DELETE', body: {'token': t});
    } catch (_) {}
    token = null;
  }
}

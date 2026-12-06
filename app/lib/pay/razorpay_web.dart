import 'dart:async';
import 'dart:convert';
import 'dart:js_interop';
import 'dart:js_interop_unsafe';

@JS('JSON.parse')
external JSObject _parse(String s);
@JS('JSON.stringify')
external String _stringify(JSAny? o);

Future<void> _loadScript() async {
  if (globalContext.has('Razorpay')) return;
  final doc = globalContext['document'] as JSObject;
  final s = doc.callMethod<JSObject>('createElement'.toJS, 'script'.toJS);
  s['src'] = 'https://checkout.razorpay.com/v1/checkout.js'.toJS;
  final done = Completer<void>();
  s['onload'] = (() => done.complete()).toJS;
  s['onerror'] = (() => done.completeError('Could not load Razorpay')).toJS;
  (doc['head'] as JSObject).callMethod('appendChild'.toJS, s);
  await done.future;
}

/// Opens Razorpay's checkout over the page and returns its reply, or null if closed.
Future<Map<String, dynamic>?> openRazorpayInPage(Map<String, dynamic> options) async {
  await _loadScript();
  final done = Completer<Map<String, dynamic>?>();
  final o = _parse(jsonEncode(options));
  o['handler'] = ((JSAny r) {
    if (!done.isCompleted) done.complete(Map<String, dynamic>.from(jsonDecode(_stringify(r))));
  }).toJS;
  o['modal'] = _parse('{}')..['ondismiss'] = (() {
    if (!done.isCompleted) done.complete(null);
  }).toJS;
  final ctor = globalContext['Razorpay'] as JSFunction;
  ctor.callAsConstructor<JSObject>(o).callMethod('open'.toJS);
  return done.future;
}

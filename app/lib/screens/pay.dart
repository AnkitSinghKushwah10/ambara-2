import 'dart:convert';
import 'package:material_ui/material_ui.dart';
import 'package:webview_flutter/webview_flutter.dart';
import '../api.dart';
import '../i18n.dart';
import '../theme.dart';

/// Razorpay's own checkout, opened in a web view. It hands back the
/// payment id, order id and signature, which the API then verifies.
class PayScreen extends StatefulWidget {
  final Map<String, dynamic> order;
  final User user;
  const PayScreen({super.key, required this.order, required this.user});
  @override
  State<PayScreen> createState() => _PayScreenState();
}

class _PayScreenState extends State<PayScreen> {
  late final WebViewController _c;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    final rp = widget.order['razorpay'];
    final opts = jsonEncode({
      'key': rp['keyId'],
      'order_id': rp['orderId'],
      'amount': rp['amount'],
      'currency': rp['currency'],
      'name': 'Ambara',
      'description': 'Order ${widget.order['number']}',
      'prefill': {'name': widget.user.name, 'email': widget.user.email, 'contact': widget.user.phone ?? ''},
      'theme': {'color': '#14122a'},
    });
    final html = '''<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{margin:0;background:#0e0d1a}</style>
<script src="https://checkout.razorpay.com/v1/checkout.js"></script></head><body><script>
var o = $opts;
o.handler = function (r) { Pay.postMessage(JSON.stringify(r)); };
o.modal = { ondismiss: function () { Pay.postMessage('dismiss'); } };
window.onload = function () { new Razorpay(o).open(); };
</script></body></html>''';
    _c = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..setBackgroundColor(A.night)
      ..addJavaScriptChannel('Pay', onMessageReceived: (m) {
        if (!mounted) return;
        if (m.message == 'dismiss') return Navigator.of(context).pop();
        Navigator.of(context).pop(Map<String, dynamic>.from(jsonDecode(m.message)));
      })
      ..setNavigationDelegate(NavigationDelegate(onPageFinished: (_) => setState(() => _loading = false)))
      ..loadHtmlString(html, baseUrl: 'https://checkout.razorpay.com');
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: Text(tr('Secure payment'), style: A.display(22))),
        body: Stack(children: [
          WebViewWidget(controller: _c),
          if (_loading) const Center(child: CircularProgressIndicator()),
        ]),
      );
}

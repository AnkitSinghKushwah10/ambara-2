// Opens Razorpay's checkout. In the apps it runs in a web view (pay.dart);
// on the web it runs right in the page.
export 'razorpay_stub.dart' if (dart.library.js_interop) 'razorpay_web.dart';

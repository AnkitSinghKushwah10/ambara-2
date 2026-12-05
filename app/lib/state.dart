import 'dart:convert';
import 'package:flutter/widgets.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:intl/intl.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'api.dart';
import 'i18n.dart' as i18n;

class BagLine {
  final String id, size;
  int qty;
  BagLine(this.id, this.size, this.qty);
  Map<String, dynamic> toJson() => {'id': id, 's': size, 'q': qty};
}

/// Everything the app shares between screens: catalogue, bag, account, currency.
class AppState extends ChangeNotifier {
  final api = Api();
  late SharedPreferences _prefs;

  Site? site;
  List<Product> products = [];
  String? loadError;
  bool loading = true;

  User? user;
  List<BagLine> bag = [];
  Currency currency = Currency.inr;

  bool get signedIn => user != null && api.token != null;
  int get bagCount => bag.fold(0, (a, b) => a + b.qty);
  Product? product(String id) => products.where((p) => p.id == id).firstOrNull;
  int get bagTotal => bag.fold(0, (a, b) => a + (product(b.id)?.price ?? 0) * b.qty);

  Future<void> init() async {
    _prefs = await SharedPreferences.getInstance();
    await initializeDateFormatting();
    final device = WidgetsBinding.instance.platformDispatcher.locale.languageCode;
    i18n.lang = _prefs.getString('lang') ?? (i18n.languages.containsKey(device) ? device : 'en');
    Intl.defaultLocale = i18n.lang;
    api.token = _prefs.getString('token');
    final u = _prefs.getString('user');
    if (u != null) user = User.fromJson(jsonDecode(u));
    try {
      bag = [for (final b in jsonDecode(_prefs.getString('bag') ?? '[]')) BagLine(b['id'], b['s'], b['q'])];
    } catch (_) {}
    await load();
    if (signedIn) {
      try {
        user = User.fromJson(await api.call('/me'));
        await _mergeServerBag();
      } on ApiError catch (e) {
        if (e.status == 401) await _setSession(null, null);
      }
    }
  }

  Future<void> load() async {
    loading = true;
    loadError = null;
    notifyListeners();
    try {
      final r = await Future.wait([api.site(), api.products()]);
      site = r[0] as Site;
      products = r[1] as List<Product>;
      final saved = _prefs.getString('currency') ?? site!.defaultCurrency;
      currency = site!.currencies.where((c) => c.code == saved).firstOrNull ?? Currency.inr;
      bag.removeWhere((b) => product(b.id) == null);
    } on ApiError catch (e) {
      loadError = e.message;
    }
    loading = false;
    notifyListeners();
  }

  // ---------- money ----------
  String money(num inr, [Currency? c]) {
    final cur = c ?? currency;
    final v = inr * cur.rate;
    final f = NumberFormat.currency(
      locale: cur.code == 'INR' ? 'en_IN' : 'en',
      symbol: cur.symbol.trim().isEmpty ? '${cur.code} ' : cur.symbol,
      decimalDigits: cur.code == 'INR' ? 0 : 2,
    );
    return f.format(v);
  }

  String get language => i18n.lang;

  void setLanguage(String code) {
    i18n.lang = code;
    Intl.defaultLocale = code;
    _prefs.setString('lang', code);
    notifyListeners();
  }

  void setCurrency(Currency c) {
    currency = c;
    _prefs.setString('currency', c.code);
    notifyListeners();
  }

  // ---------- bag ----------
  void addToBag(String id, String size, [int qty = 1]) {
    final ex = bag.where((b) => b.id == id && b.size == size).firstOrNull;
    if (ex != null) {
      ex.qty = (ex.qty + qty).clamp(1, 20);
    } else {
      bag.add(BagLine(id, size, qty));
    }
    _saveBag();
  }

  void setQty(BagLine l, int qty) {
    if (qty <= 0) {
      bag.remove(l);
    } else {
      l.qty = qty.clamp(1, 20);
    }
    _saveBag();
  }

  void clearBag() {
    bag = [];
    _saveBag(push: false);
  }

  void _saveBag({bool push = true}) {
    _prefs.setString('bag', jsonEncode([for (final b in bag) b.toJson()]));
    notifyListeners();
    if (push && signedIn) pushBag();
  }

  Future<void> pushBag() async {
    try {
      await api.call('/cart', method: 'PUT', body: {
        'items': [for (final b in bag) {'id': b.id, 'size': b.size, 'qty': b.qty}]
      });
    } catch (_) {}
  }

  Future<void> _mergeServerBag() async {
    final server = await api.call('/cart') as List;
    final local = List<BagLine>.from(bag);
    final merged = <BagLine>[for (final s in server) BagLine(s['id'], s['size'], s['qty'])];
    for (final l in local) {
      final ex = merged.where((m) => m.id == l.id && m.size == l.size).firstOrNull;
      if (ex == null) merged.add(l);
    }
    bag = merged..removeWhere((b) => product(b.id) == null && products.isNotEmpty);
    _prefs.setString('bag', jsonEncode([for (final b in bag) b.toJson()]));
    notifyListeners();
    if (local.isNotEmpty) await pushBag();
  }

  // ---------- account ----------
  Future<void> _setSession(String? token, User? u) async {
    api.token = token;
    user = u;
    if (token == null) {
      await _prefs.remove('token');
      await _prefs.remove('user');
    } else {
      await _prefs.setString('token', token);
      await _prefs.setString('user', jsonEncode(u!.toJson()));
    }
    notifyListeners();
  }

  Future<void> signIn(String email, String password) async {
    final r = await api.call('/auth/login', method: 'POST', body: {'email': email, 'password': password});
    await _setSession(r['token'], User.fromJson(r['user']));
    await _mergeServerBag();
  }

  Future<void> signUp(String name, String email, String password) async {
    final r = await api.call('/auth/signup', method: 'POST', body: {'name': name, 'email': email, 'password': password});
    await _setSession(r['token'], User.fromJson(r['user']));
    await _mergeServerBag();
  }

  Future<String> forgot(String email) async {
    final r = await api.call('/auth/forgot', method: 'POST', body: {'email': email});
    return r['message'] ?? 'If that email has an account, a reset link is on its way.';
  }

  Future<void> updateProfile(String name, String phone) async {
    final r = await api.call('/me', method: 'PATCH', body: {'name': name, 'phone': phone});
    await _setSession(api.token, User.fromJson(r));
  }

  Future<void> signOut() async {
    await _setSession(null, null);
    clearBag();
  }
}

class Scope extends InheritedNotifier<AppState> {
  const Scope({super.key, required AppState state, required super.child}) : super(notifier: state);
  static AppState of(BuildContext c) => c.dependOnInheritedWidgetOfExactType<Scope>()!.notifier!;
  static AppState read(BuildContext c) => c.getInheritedWidgetOfExactType<Scope>()!.notifier!;
}

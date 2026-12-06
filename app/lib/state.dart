import 'dart:async';
import 'dart:convert';
import 'package:flutter/widgets.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:intl/intl.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'api.dart';
import 'phone_notes.dart';
import 'push.dart';
import 'i18n.dart' as i18n;

class BagLine {
  final String id, size;
  int qty;
  BagLine(this.id, this.size, this.qty);
  Map<String, dynamic> toJson() => {'id': id, 's': size, 'q': qty};
}

/// Everything the app shares between screens: catalogue, bag, account, currency.
class AppState extends ChangeNotifier with WidgetsBindingObserver {
  final api = Api();
  late SharedPreferences _prefs;

  Site? site;
  List<Product> products = [];
  String? loadError;
  bool loading = true;

  User? user;
  List<BagLine> bag = [];
  Currency currency = Currency.inr;

  /// True when the shop could not be reached and we are showing the last saved copy.
  bool offline = false;

  /// Saved pieces (hearts). Kept on this phone.
  Set<String> wish = {};

  /// The wedding planner board: one list of piece ids for each ceremony.
  static const ceremonies = ['Haldi', 'Mehendi', 'Sangeet', 'Pheras', 'Reception'];
  Map<String, List<String>> plan = {for (final c in ceremonies) c: <String>[]};

  /// Body measurements for size advice, in centimetres.
  Map<String, double> measures = {};

  /// Order updates: the status we last showed for each order, and the orders themselves.
  Map<String, String> _seen = {};
  List<Map<String, dynamic>> orders = [];
  Set<int> unseen = {};

  /// Store visits and video consults, with changes the shop made since I last looked.
  List<Map<String, dynamic>> appointments = [];
  Set<int> unseenAppts = {};

  bool get signedIn => user != null && api.token != null;
  int get bagCount => bag.fold(0, (a, b) => a + b.qty);
  Product? product(String id) => products.where((p) => p.id == id).firstOrNull;
  int get bagTotal => bag.fold(0, (a, b) => a + (product(b.id)?.price ?? 0) * b.qty);

  Future<void> init() async {
    _prefs = await SharedPreferences.getInstance();
    WidgetsBinding.instance.addObserver(this);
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
    wish = Set<String>.from(_prefs.getStringList('wish') ?? const []);
    try {
      final saved = Map<String, dynamic>.from(jsonDecode(_prefs.getString('plan') ?? '{}'));
      for (final c in ceremonies) {
        plan[c] = List<String>.from(saved[c] ?? const []);
      }
    } catch (_) {}
    try {
      measures = {for (final e in Map<String, dynamic>.from(jsonDecode(_prefs.getString('measures') ?? '{}')).entries) e.key: (e.value as num).toDouble()};
    } catch (_) {}
    try {
      _seen = Map<String, String>.from(jsonDecode(_prefs.getString('seen') ?? '{}'));
    } catch (_) {}
    await load();
    if (signedIn) {
      try {
        user = User.fromJson(await api.call('/me'));
        await _mergeServerBag();
        await refreshOrders();
        _startNotes();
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
      dynamic siteJson, productsJson;
      try {
        final r = await Future.wait([api.call('/site'), api.call('/products')]);
        siteJson = r[0];
        productsJson = r[1];
        offline = false;
        // Keep a copy so the shop can be browsed without a connection.
        _prefs.setString('cache_site', jsonEncode(siteJson));
        _prefs.setString('cache_products', jsonEncode(productsJson));
      } on ApiError {
        final cs = _prefs.getString('cache_site'), cp = _prefs.getString('cache_products');
        if (cs == null || cp == null) rethrow;
        siteJson = jsonDecode(cs);
        productsJson = jsonDecode(cp);
        offline = true;
      }
      site = Site.fromJson(siteJson);
      products = [for (final p in productsJson) Product.fromJson(p)];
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
      _startNotes();
    }
    if (token == null) {
      _poll?.cancel();
      notes = [];
      unreadNotes = 0;
      await _prefs.remove('lastNote');
    }
    notifyListeners();
  }

  /// After sign-in: ask for notification permission once and start checking for messages.
  Future<void> _startNotes() async {
    await PhoneNotes.init();
    await PhoneNotes.askPermission();
    await Push.register(api);
    await checkNotes();
    _startPoll();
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
    await Push.unregister(api);
    await _setSession(null, null);
    orders = [];
    unseen = {};
    appointments = [];
    unseenAppts = {};
    clearBag();
  }

  /// Deletes the account on the server, then signs out on this phone.
  Future<void> deleteAccount(String password) async {
    await api.call('/me', method: 'DELETE', body: {'password': password});
    await _prefs.remove('seen');
    _seen = {};
    await signOut();
  }

  /// Coming back to the app checks for order changes; while it is open it checks every minute.
  Timer? _poll;
  @override
  void didChangeAppLifecycleState(AppLifecycleState s) {
    if (s == AppLifecycleState.resumed) {
      refreshOrders();
      checkNotes();
      _startPoll();
    } else if (s == AppLifecycleState.paused) {
      _poll?.cancel();
    }
  }

  void _startPoll() {
    _poll?.cancel();
    _poll = Timer.periodic(const Duration(minutes: 1), (_) {
      checkNotes();
    });
  }

  // ---------- messages from the shop (order placed, shipped, delivered...) ----------
  int unreadNotes = 0;
  List<Map<String, dynamic>> notes = [];

  /// Fetches the shop's messages and shows new ones as phone notifications.
  Future<void> checkNotes() async {
    if (!signedIn) return;
    try {
      final r = Map<String, dynamic>.from(await api.call('/notifications'));
      notes = [for (final n in r['items'] as List) Map<String, dynamic>.from(n)];
      unreadNotes = (r['unread'] as num?)?.toInt() ?? 0;
    } catch (_) {
      return;
    }
    final last = _prefs.getInt('lastNote');
    final newest = notes.isEmpty ? 0 : notes.map((n) => n['id'] as int).reduce((a, b) => a > b ? a : b);
    if (last != null) {
      for (final n in notes.reversed.where((n) => (n['id'] as int) > last && n['read'] != true).take(3)) {
        await PhoneNotes.show(n['id'] as int, '${n['title']}', '${n['body']}');
      }
      if (notes.any((n) => (n['id'] as int) > last)) refreshOrders();
    }
    if (last == null || newest > last) await _prefs.setInt('lastNote', newest);
    notifyListeners();
  }

  Future<void> markNotesRead() async {
    if (unreadNotes == 0) return;
    unreadNotes = 0;
    notifyListeners();
    try {
      await api.call('/notifications/read', method: 'POST', body: {});
    } catch (_) {}
  }

  // ---------- order updates ----------
  int get updateCount => unseen.length + unseenAppts.length;

  static String _apptKey(Map a) => '${a['status']}|${a['staffNote'] ?? ''}';

  /// Loads my orders and works out which ones changed since I last looked.
  Future<void> refreshOrders() async {
    if (!signedIn) return;
    try {
      final r = await Future.wait([api.call('/orders'), api.call('/appointments')]);
      orders = [for (final o in r[0] as List) Map<String, dynamic>.from(o)];
      appointments = [for (final a in r[1] as List) Map<String, dynamic>.from(a)];
    } catch (_) {
      return;
    }
    final first = _seen.isEmpty;
    unseen = {
      for (final o in orders)
        if (!first && _seen['${o['id']}'] != o['status']) o['id'] as int
    };
    // A booking I just made is not news; a change by the shop is.
    unseenAppts = {
      for (final a in appointments)
        if (!first && _seen['a${a['id']}'] != null && _seen['a${a['id']}'] != _apptKey(a)) a['id'] as int
    };
    for (final a in appointments) {
      _seen.putIfAbsent('a${a['id']}', () => _apptKey(a));
    }
    _prefs.setString('seen', jsonEncode(_seen));
    if (first) _markSeen();
    notifyListeners();
  }

  void markOrdersSeen() {
    unseen = {};
    unseenAppts = {};
    _markSeen();
    notifyListeners();
  }

  void _markSeen() {
    _seen = {
      for (final o in orders) '${o['id']}': '${o['status']}',
      for (final a in appointments) 'a${a['id']}': _apptKey(a),
    };
    _prefs.setString('seen', jsonEncode(_seen));
  }

  // ---------- appointments ----------
  Future<Map<String, dynamic>> book(Map<String, dynamic> body) async {
    final a = Map<String, dynamic>.from(await api.call('/appointments', method: 'POST', body: body));
    appointments = [a, ...appointments];
    _seen['a${a['id']}'] = _apptKey(a);
    _prefs.setString('seen', jsonEncode(_seen));
    notifyListeners();
    return a;
  }

  Future<void> cancelAppointment(int id) async {
    final a = Map<String, dynamic>.from(await api.call('/appointments/$id/cancel', method: 'POST'));
    appointments = [for (final x in appointments) x['id'] == id ? a : x];
    _seen['a$id'] = _apptKey(a);
    _prefs.setString('seen', jsonEncode(_seen));
    notifyListeners();
  }

  /// Upcoming bookings that are still on, soonest first.
  List<Map<String, dynamic>> get upcoming {
    final now = DateTime.now().subtract(const Duration(hours: 1));
    return appointments.where((a) => ['booked', 'confirmed'].contains(a['status']) && DateTime.parse(a['startsAt']).isAfter(now)).toList()
      ..sort((a, b) => '${a['startsAt']}'.compareTo('${b['startsAt']}'));
  }

  // ---------- wishlist ----------
  bool wished(String id) => wish.contains(id);

  /// Returns true when the piece is now saved.
  bool toggleWish(String id) {
    final added = wish.add(id);
    if (!added) wish.remove(id);
    _prefs.setStringList('wish', wish.toList());
    notifyListeners();
    return added;
  }

  List<Product> get wishProducts => [for (final id in wish) ?product(id)];

  // ---------- wedding planner ----------
  bool inPlan(String ceremony, String id) => plan[ceremony]!.contains(id);

  void togglePlan(String ceremony, String id) {
    final l = plan[ceremony]!;
    l.contains(id) ? l.remove(id) : l.add(id);
    _prefs.setString('plan', jsonEncode(plan));
    notifyListeners();
  }

  int get planCount => plan.values.fold(0, (a, b) => a + b.length);

  // ---------- measurements ----------
  void saveMeasures(Map<String, double> m) {
    measures = m;
    _prefs.setString('measures', jsonEncode(m));
    notifyListeners();
  }

  // ---------- small on-device cache, for colour search ----------
  String? cached(String key) => _prefs.getString(key);
  void cache(String key, String value) => _prefs.setString(key, value);
}

class Scope extends InheritedNotifier<AppState> {
  const Scope({super.key, required AppState state, required super.child}) : super(notifier: state);
  static AppState of(BuildContext c) => c.dependOnInheritedWidgetOfExactType<Scope>()!.notifier!;
  static AppState read(BuildContext c) => c.getInheritedWidgetOfExactType<Scope>()!.notifier!;
}

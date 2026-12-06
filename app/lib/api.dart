import 'dart:convert';
import 'package:http/http.dart' as http;
import 'config.dart';
import 'i18n.dart';

class ApiError implements Exception {
  final String message;
  final int status;
  ApiError(this.message, [this.status = 0]);
  @override
  String toString() => message;
}

/// Image URL for a product photo. Photos in /img go through the website's
/// image optimiser (AVIF/WebP, sized for phones); uploads are used as they are.
String imageUrl(String? path, {int w = 828, int q = 75}) {
  if (path == null || path.isEmpty) return '';
  if (path.startsWith('http')) return path;
  final p = path.startsWith('/') ? path : '/$path';
  if (p.startsWith('/img/')) return '${Config.baseUrl}/_next/image?url=${Uri.encodeComponent(p)}&w=$w&q=$q';
  return '${Config.baseUrl}$p';
}

class Product {
  final String id, kind, name, category, town, description, image, imageAlt;
  final String? fabric, tag;
  final int price;
  final int? weeks;
  final bool bridal, inStock;
  final List<String> sizes;
  final Map<String, dynamic> details;
  Product.fromJson(Map<String, dynamic> j)
      : id = j['id'],
        kind = j['kind'] ?? 'single',
        name = j['name'] ?? '',
        category = j['category'] ?? '',
        town = j['town'] ?? '',
        description = j['description'] ?? '',
        image = j['image'] ?? '',
        imageAlt = j['imageAlt'] ?? '',
        fabric = j['fabric'],
        tag = (j['tag'] ?? '').toString().isEmpty ? null : j['tag'],
        price = (j['price'] as num).round(),
        weeks = (j['weeks'] as num?)?.round(),
        bridal = j['bridal'] == true,
        inStock = j['inStock'] == true,
        sizes = List<String>.from(j['sizes'] ?? const []),
        details = Map<String, dynamic>.from(j['details'] ?? const {});
  bool get isPair => kind == 'pair';
  String get townShort => town.split(',').first;
}

class Category {
  final String name, slug;
  final bool inNav;
  Category.fromJson(Map<String, dynamic> j) : name = j['name'], slug = j['slug'], inNav = j['inNav'] == true;
}

class Currency {
  final String code, symbol, locale;
  final double rate;
  const Currency(this.code, this.symbol, this.rate, this.locale);
  Currency.fromJson(Map<String, dynamic> j)
      : code = j['code'],
        symbol = j['symbol'] ?? '',
        rate = (j['rate'] as num).toDouble(),
        locale = j['locale'] ?? 'en';
  static const inr = Currency('INR', '₹', 1, 'en-IN');
}

class Site {
  final Map<String, dynamic> content;
  final List<Category> categories;
  final List<Map<String, dynamic>> pages;
  final List<Currency> currencies;
  final String defaultCurrency;
  final List<String> payMethods;
  final String? razorpayKeyId;

  /// True when the server has a real 360° try-on service switched on.
  final bool tryOn360;

  /// True when the shop has an AI photo try-on service switched on (admin → AI try-on).
  final bool tryOnAI;
  Site.fromJson(Map<String, dynamic> j)
      : content = Map<String, dynamic>.from(j['content'] ?? {}),
        categories = [for (final c in j['categories'] ?? []) Category.fromJson(c)],
        pages = [for (final p in j['pages'] ?? []) Map<String, dynamic>.from(p)],
        currencies = [for (final c in j['currencies']?['list'] ?? []) Currency.fromJson(c)],
        defaultCurrency = j['currencies']?['default'] ?? 'INR',
        payMethods = List<String>.from(j['payments']?['methods'] ?? ['cod']),
        razorpayKeyId = j['payments']?['razorpayKeyId'],
        tryOn360 = j['features']?['tryOn360'] == true,
        tryOnAI = j['features']?['tryOnAI'] == true;
  /// CMS text, in the app's language when the text still matches a known translation.
  String text(String k, [String fallback = '']) => tr((content[k] ?? fallback).toString().replaceAll(RegExp(r'<[^>]+>'), ''));
}

class User {
  final int id;
  final String name, email;
  final String? phone;
  final String role;
  User.fromJson(Map<String, dynamic> j)
      : id = j['id'],
        name = j['name'] ?? '',
        email = j['email'] ?? '',
        phone = j['phone'],
        role = j['role'] ?? 'customer';
  Map<String, dynamic> toJson() => {'id': id, 'name': name, 'email': email, 'phone': phone, 'role': role};
}

class Address {
  int? id;
  String label, name, phone, line1, line2, city, state, pin, country;
  bool isDefault;
  Address({this.id, this.label = '', this.name = '', this.phone = '', this.line1 = '', this.line2 = '', this.city = '', this.state = '', this.pin = '', this.country = 'India', this.isDefault = false});
  Address.fromJson(Map<String, dynamic> j)
      : id = j['id'],
        label = j['label'] ?? '',
        name = j['name'] ?? '',
        phone = j['phone'] ?? '',
        line1 = j['line1'] ?? '',
        line2 = j['line2'] ?? '',
        city = j['city'] ?? '',
        state = j['state'] ?? '',
        pin = j['pin'] ?? '',
        country = j['country'] ?? 'India',
        isDefault = j['isDefault'] == true;
  Map<String, dynamic> toJson() => {'label': label, 'name': name, 'phone': phone, 'line1': line1, 'line2': line2, 'city': city, 'state': state, 'pin': pin, 'country': country, 'isDefault': isDefault};
  String get oneLine => [line1, line2, city, state, pin, country].where((s) => s.isNotEmpty).join(', ');
}

class Api {
  String? token;
  final _c = http.Client();

  Future<dynamic> call(String path, {String method = 'GET', Object? body, Duration timeout = const Duration(seconds: 20)}) async {
    final uri = Uri.parse('${Config.baseUrl}/api$path');
    final h = {'Accept': 'application/json', if (body != null) 'Content-Type': 'application/json', if (token != null) 'Authorization': 'Bearer $token'};
    http.Response r;
    try {
      final req = http.Request(method, uri)..headers.addAll(h);
      if (body != null) req.body = jsonEncode(body);
      r = await http.Response.fromStream(await _c.send(req).timeout(timeout));
    } catch (_) {
      throw ApiError('We could not reach the atelier. Check your connection and try again.');
    }
    dynamic j;
    try {
      j = r.body.isEmpty ? null : jsonDecode(utf8.decode(r.bodyBytes));
    } catch (_) {}
    if (r.statusCode >= 400) throw ApiError(j is Map && j['error'] != null ? j['error'] : 'Something went wrong (${r.statusCode}).', r.statusCode);
    return j;
  }

  Future<Site> site() async => Site.fromJson(await call('/site'));
  Future<List<Product>> products() async => [for (final p in await call('/products')) Product.fromJson(p)];
  Future<Map<String, dynamic>> page(String slug) async => Map<String, dynamic>.from(await call('/pages/$slug'));
}

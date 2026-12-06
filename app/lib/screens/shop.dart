import 'package:material_ui/material_ui.dart';
import 'package:flutter_animate/flutter_animate.dart';
import '../api.dart';
import '../i18n.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets/ui.dart';

class ShopScreen extends StatefulWidget {
  const ShopScreen({super.key});
  @override
  State<ShopScreen> createState() => ShopScreenState();
}

enum _Sort { featured, low, high }

class ShopScreenState extends State<ShopScreen> {
  String filter = 'All';
  String query = '';
  _Sort sort = _Sort.featured;
  final _search = TextEditingController();

  void setFilter(String f) => setState(() => filter = f);

  List<Product> _items(AppState s) {
    final q = query.toLowerCase();
    final out = s.products.where((p) {
      final okF = switch (filter) {
        'All' => true,
        'Bridal' => p.bridal,
        'Pairs' => p.isPair,
        _ => p.category == filter,
      };
      final okQ = q.isEmpty || '${p.name} ${p.town} ${p.fabric ?? ''} ${p.category}'.toLowerCase().contains(q);
      return okF && okQ;
    }).toList();
    if (sort == _Sort.low) out.sort((a, b) => a.price.compareTo(b.price));
    if (sort == _Sort.high) out.sort((a, b) => b.price.compareTo(a.price));
    return out;
  }

  @override
  Widget build(BuildContext context) {
    final s = Scope.of(context);
    final filters = ['All', 'Bridal', ...?s.site?.categories.where((c) => c.inNav).map((c) => c.name), 'Pairs'];
    final items = _items(s);
    return Scaffold(
      body: NestedScrollView(
        headerSliverBuilder: (_, _) => [
          SliverAppBar(
            pinned: true,
            expandedHeight: 150,
            backgroundColor: A.night,
            flexibleSpace: FlexibleSpaceBar(
              titlePadding: const EdgeInsetsDirectional.only(start: 20, bottom: 14),
              centerTitle: false,
              title: Text(tr('The collection'), style: A.display(24)),
              background: Stack(children: [
                const Positioned.fill(child: DecoratedBox(decoration: BoxDecoration(gradient: A.heroGradient))),
                const Positioned(right: -90, top: -70, child: Mandala(size: 260, opacity: .2)),
                Positioned(left: 20, bottom: 52, child: Eyebrow(tr('{n} handwoven pieces', {'n': s.products.length}))),
              ]),
            ),
            actions: [
              PopupMenuButton<_Sort>(
                icon: const Icon(Icons.tune),
                color: A.deep,
                initialValue: sort,
                onSelected: (v) => setState(() => sort = v),
                itemBuilder: (_) => [
                  PopupMenuItem(value: _Sort.featured, child: Text(tr('Featured'), style: A.body(14))),
                  PopupMenuItem(value: _Sort.low, child: Text(tr('Price: low to high'), style: A.body(14))),
                  PopupMenuItem(value: _Sort.high, child: Text(tr('Price: high to low'), style: A.body(14))),
                ],
              ),
              const SizedBox(width: 4),
            ],
          ),
          SliverPersistentHeader(
            pinned: true,
            delegate: _Bar(
              height: 120,
              child: Container(
                color: A.night,
                padding: const EdgeInsets.only(top: 12),
                child: Column(children: [
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 20),
                    child: TextField(
                      controller: _search,
                      onChanged: (v) => setState(() => query = v),
                      decoration: InputDecoration(
                        isDense: true,
                        hintText: tr('Search Banarasi, Lucknow, velvet…'),
                        prefixIcon: const Icon(Icons.search, color: A.mut),
                        suffixIcon: query.isEmpty
                            ? null
                            : IconButton(
                                icon: const Icon(Icons.close, color: A.mut),
                                onPressed: () => setState(() {
                                  _search.clear();
                                  query = '';
                                })),
                      ),
                    ),
                  ),
                  const SizedBox(height: 12),
                  SizedBox(
                    height: 38,
                    child: ListView.separated(
                      scrollDirection: Axis.horizontal,
                      padding: const EdgeInsets.symmetric(horizontal: 20),
                      itemCount: filters.length,
                      separatorBuilder: (_, _) => const SizedBox(width: 8),
                      itemBuilder: (_, i) {
                        final on = filters[i] == filter;
                        return GestureDetector(
                          onTap: () => setFilter(filters[i]),
                          child: AnimatedContainer(
                            duration: 250.ms,
                            curve: A.ease,
                            padding: const EdgeInsets.symmetric(horizontal: 16),
                            alignment: Alignment.center,
                            decoration: BoxDecoration(
                              color: on ? A.zari : Colors.transparent,
                              border: Border.all(color: on ? A.zari : A.zari.withValues(alpha: .4)),
                              borderRadius: BorderRadius.circular(19),
                            ),
                            child: Text(tr(filters[i]), style: A.body(13, color: on ? A.deep : A.ink, weight: on ? FontWeight.w500 : FontWeight.w400, spacing: .4)),
                          ),
                        );
                      },
                    ),
                  ),
                ]),
              ),
            ),
          ),
        ],
        body: AnimatedSwitcher(
          duration: 350.ms,
          child: items.isEmpty
              ? Empty(key: const ValueKey('empty'), icon: Icons.search_off, title: tr('Nothing on the loom'), text: tr('Try another word or filter.'))
              : GridView.builder(
                  key: ValueKey('$filter|$query|$sort'),
                  padding: const EdgeInsets.fromLTRB(20, 18, 20, 120),
                  gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(crossAxisCount: 2, mainAxisSpacing: 22, crossAxisSpacing: 14, childAspectRatio: .5),
                  itemCount: items.length,
                  itemBuilder: (_, i) => ProductCard(items[i], index: i, hero: 'shop'),
                ),
        ),
      ),
    );
  }
}

class _Bar extends SliverPersistentHeaderDelegate {
  final double height;
  final Widget child;
  _Bar({required this.height, required this.child});
  @override
  double get minExtent => height;
  @override
  double get maxExtent => height;
  @override
  Widget build(BuildContext context, double shrinkOffset, bool overlapsContent) => child;
  @override
  bool shouldRebuild(_Bar old) => true;
}

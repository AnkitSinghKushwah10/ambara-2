import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:share_plus/share_plus.dart';
import '../api.dart';
import '../i18n.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets/ui.dart';

/// Each ceremony with its Hindi name, a mood line and a colour.
const ceremonyInfo = {
  'Haldi': ('हल्दी', 'Yellows and light cottons for the turmeric morning.', Color(0xFFE8B931)),
  'Mehendi': ('मेहंदी', 'Greens, florals and twirl-ready lehengas.', Color(0xFF6E9E5B)),
  'Sangeet': ('संगीत', 'Shine and movement for a night of dancing.', Color(0xFFB05CC8)),
  'Pheras': ('फेरे', 'The heirloom look: reds, zari and the bridal veil.', Color(0xFFC8364E)),
  'Reception': ('रिसेप्शन', 'Evening couture, jewel tones and a sharp sherwani.', Color(0xFF4A6FD1)),
};

/// Wedding planner board: choose what each of you wears to every ceremony.
class PlannerScreen extends StatelessWidget {
  const PlannerScreen({super.key});

  static Future<void> share(BuildContext context) async {
    final s = Scope.read(context);
    final out = <String>[tr('Our wedding looks, from Ambara'), ''];
    for (final c in AppState.ceremonies) {
      final ps = [for (final id in s.plan[c]!) ?s.product(id)];
      if (ps.isEmpty) continue;
      out.add('${tr(c)} (${ceremonyInfo[c]!.$1})');
      for (final p in ps) {
        out.add('• ${p.name}: ${productLink(p)}');
      }
      out.add('');
    }
    final box = context.findRenderObject() as RenderBox?;
    await SharePlus.instance.share(ShareParams(
      text: out.join('\n').trim(),
      subject: tr('Our wedding looks, from Ambara'),
      sharePositionOrigin: box == null ? null : box.localToGlobal(Offset.zero) & box.size,
    ));
  }

  @override
  Widget build(BuildContext context) {
    final s = Scope.of(context);
    final total = s.plan.values.expand((l) => l).toSet().fold<int>(0, (a, id) => a + (s.product(id)?.price ?? 0));
    return Scaffold(
      appBar: AppBar(
        title: Text(tr('Wedding planner'), style: A.display(24)),
        actions: [
          if (s.planCount > 0)
            Builder(builder: (c) => IconButton(tooltip: tr('Share the plan'), icon: const Icon(Icons.ios_share, color: A.zari), onPressed: () => share(c))),
        ],
      ),
      body: ListView(padding: const EdgeInsets.fromLTRB(20, 4, 20, 130), children: [
        Text(tr('Five ceremonies, one story'), style: A.display(34)).reveal(),
        const SizedBox(height: 6),
        Text(tr('Pick a look for each ceremony. The board stays on this phone, and you can share it with family.'), style: A.body(14.5, color: A.mut)).reveal(i: 1),
        if (total > 0) ...[
          const SizedBox(height: 14),
          Text(tr('All looks together: {total}', {'total': s.money(total)}), style: A.body(14, color: A.zari)).reveal(i: 2),
        ],
        const SizedBox(height: 20),
        for (final (i, c) in AppState.ceremonies.indexed) _Ceremony(c).reveal(i: 2 + i),
      ]),
    );
  }
}

class _Ceremony extends StatelessWidget {
  final String name;
  const _Ceremony(this.name);
  @override
  Widget build(BuildContext context) {
    final s = Scope.of(context);
    final info = ceremonyInfo[name]!;
    final ps = [for (final id in s.plan[name]!) ?s.product(id)];
    return Container(
      margin: const EdgeInsets.only(bottom: 16),
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(color: A.surface, borderRadius: BorderRadius.circular(6)),
      child: Container(
      decoration: BoxDecoration(border: Border(left: BorderSide(color: info.$3, width: 4))),
      padding: const EdgeInsets.fromLTRB(16, 14, 12, 16),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
          Text(tr(name), style: A.display(26)),
          const SizedBox(width: 10),
          Padding(padding: const EdgeInsets.only(bottom: 4), child: Text(info.$1, style: A.deva(15, color: info.$3))),
          const Spacer(),
          Text(ps.length == 1 ? tr('1 look') : tr('{n} looks', {'n': ps.length}), style: A.body(12, color: A.mut)),
        ]),
        const SizedBox(height: 2),
        Text(tr(info.$2), style: A.body(13, color: A.mut)),
        const SizedBox(height: 12),
        SizedBox(
          height: 112,
          child: ListView(scrollDirection: Axis.horizontal, children: [
            for (final p in ps)
              Padding(
                padding: const EdgeInsets.only(right: 10),
                child: GestureDetector(
                  onTap: () => openProduct(context, p, hero: 'plan-$name-${p.id}'),
                  onLongPress: () {
                    HapticFeedback.mediumImpact();
                    s.togglePlan(name, p.id);
                    toast(context, tr('Removed from {c}', {'c': tr(name)}));
                  },
                  child: Semantics(
                    label: p.name,
                    button: true,
                    child: ClipRRect(
                      borderRadius: BorderRadius.circular(3),
                      child: SizedBox(width: 88, height: 112, child: Hero(tag: 'plan-$name-${p.id}', child: Photo(p.image, w: 256))),
                    ),
                  ),
                ),
              ),
            GestureDetector(
              onTap: () => _pick(context),
              child: Semantics(
                button: true,
                label: tr('Add a look to {c}', {'c': tr(name)}),
                child: Container(
                  width: 88,
                  decoration: BoxDecoration(borderRadius: BorderRadius.circular(3), border: Border.all(color: info.$3.withValues(alpha: .6))),
                  child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
                    Icon(Icons.add, color: info.$3),
                    const SizedBox(height: 4),
                    Text(tr('Add'), style: A.body(12, color: A.ink)),
                  ]),
                ),
              ),
            ),
          ]),
        ),
        if (ps.isNotEmpty) ...[
          const SizedBox(height: 8),
          Text(tr('Long-press a look to remove it.'), style: A.body(11.5, color: A.mut)),
        ],
      ]),
      ),
    );
  }

  void _pick(BuildContext context) {
    final s = Scope.read(context);
    // Saved pieces first, then the rest of the occasion wear.
    final pool = <Product>[...s.wishProducts, ...s.products.where((p) => !s.wished(p.id) && (p.bridal || p.isPair || p.tag != null))];
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: A.deep,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
      builder: (c) => DraggableScrollableSheet(
        expand: false,
        initialChildSize: .75,
        maxChildSize: .92,
        builder: (c, scroll) => Scope(
          state: s,
          child: Builder(builder: (c) {
            final st = Scope.of(c);
            return Column(children: [
              const SizedBox(height: 10),
              Container(width: 40, height: 4, decoration: BoxDecoration(color: A.line, borderRadius: BorderRadius.circular(2))),
              Padding(padding: const EdgeInsets.fromLTRB(20, 16, 20, 4), child: Text(tr('Looks for {c}', {'c': tr(name)}), style: A.display(26))),
              if (s.wish.isNotEmpty) Text(tr('Your saved pieces come first.'), style: A.body(12.5, color: A.mut)),
              Expanded(
                child: GridView.builder(
                  controller: scroll,
                  padding: const EdgeInsets.fromLTRB(16, 14, 16, 30),
                  gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(crossAxisCount: 3, mainAxisSpacing: 10, crossAxisSpacing: 10, childAspectRatio: .62),
                  itemCount: pool.length,
                  itemBuilder: (_, i) {
                    final p = pool[i];
                    final on = st.inPlan(name, p.id);
                    return GestureDetector(
                      onTap: () {
                        HapticFeedback.selectionClick();
                        st.togglePlan(name, p.id);
                      },
                      child: Semantics(
                        label: p.name,
                        selected: on,
                        button: true,
                        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                          Expanded(
                            child: Stack(fit: StackFit.expand, children: [
                              ClipRRect(borderRadius: BorderRadius.circular(3), child: Photo(p.image, w: 256)),
                              AnimatedContainer(
                                duration: const Duration(milliseconds: 200),
                                decoration: BoxDecoration(
                                  borderRadius: BorderRadius.circular(3),
                                  border: Border.all(color: on ? A.zari : Colors.transparent, width: 2.5),
                                  color: on ? A.night.withValues(alpha: .35) : Colors.transparent,
                                ),
                              ),
                              if (on) const Positioned(top: 6, right: 6, child: Icon(Icons.check_circle, color: A.zari, size: 22)),
                              if (s.wished(p.id)) const Positioned(top: 6, left: 6, child: Icon(Icons.favorite, color: A.rani, size: 16)),
                            ]),
                          ),
                          const SizedBox(height: 5),
                          Text(p.name, style: A.body(11.5), maxLines: 2, overflow: TextOverflow.ellipsis),
                        ]),
                      ),
                    );
                  },
                ),
              ),
            ]);
          }),
        ),
      ),
    );
  }
}

/// From a product page: choose which ceremonies this piece is for.
void showPlanSheet(BuildContext context, Product p) {
  final s = Scope.read(context);
  showModalBottomSheet(
    context: context,
    backgroundColor: A.deep,
    shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
    builder: (c) => Scope(
      state: s,
      child: Builder(builder: (c) {
        final st = Scope.of(c);
        return SafeArea(
          child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
            const SizedBox(height: 10),
            Center(child: Container(width: 40, height: 4, decoration: BoxDecoration(color: A.line, borderRadius: BorderRadius.circular(2)))),
            Padding(padding: const EdgeInsets.fromLTRB(20, 16, 20, 2), child: Text(tr('Wear it to…'), style: A.display(26))),
            Padding(padding: const EdgeInsets.fromLTRB(20, 0, 20, 8), child: Text(p.name, style: A.body(13, color: A.mut))),
            for (final cer in AppState.ceremonies)
              CheckboxListTile(
                value: st.inPlan(cer, p.id),
                activeColor: A.zari,
                checkColor: A.deep,
                contentPadding: const EdgeInsets.symmetric(horizontal: 20),
                secondary: SizedBox(width: 64, child: Text(ceremonyInfo[cer]!.$1, style: A.deva(14, color: ceremonyInfo[cer]!.$3))),
                title: Text(tr(cer), style: A.body(16)),
                onChanged: (_) {
                  HapticFeedback.selectionClick();
                  st.togglePlan(cer, p.id);
                },
              ),
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 8, 20, 16),
              child: Btn(tr('Open the planner'), style: BtnStyle.line, onTap: () {
                Navigator.pop(c);
                Navigator.of(context).push(MaterialPageRoute(builder: (_) => const PlannerScreen()));
              }),
            ),
          ]),
        );
      }),
    ),
  );
}

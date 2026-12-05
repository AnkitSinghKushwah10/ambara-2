import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:flutter_animate/flutter_animate.dart';
import '../api.dart';
import '../colours.dart';
import '../i18n.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets/ui.dart';
import 'support.dart';

/// Style finder: four quick questions, then pieces that fit. The matching is
/// simple rules on the phone, not a remote AI service.
class StylistScreen extends StatefulWidget {
  const StylistScreen({super.key});
  @override
  State<StylistScreen> createState() => _StylistScreenState();
}

class _StylistScreenState extends State<StylistScreen> {
  static const whoOpts = ['The bride', 'The groom', 'The couple', 'A guest (her)', 'A guest (him)', 'A child'];
  static const whenOpts = ['The wedding day', 'Haldi or mehendi', 'Sangeet or reception', 'A festival', 'A gift'];
  static const budgets = [(0, 50000), (50000, 150000), (150000, 300000), (0, 1 << 30)];
  static const colourOpts = [
    ('Red', Color(0xFFC8364E)), ('Pink', Color(0xFFD9679B)), ('Gold', Color(0xFFD4A537)), ('Green', Color(0xFF5F8F4E)),
    ('Blue', Color(0xFF3557B7)), ('Purple', Color(0xFF6B3FA0)), ('Ivory', Color(0xFFF1E9DA)),
  ];

  final _page = PageController();
  int step = 0;
  String? who, when;
  int? budget;
  Color? colour;
  bool anyColour = false;
  Map<String, Color>? _colours;

  @override
  void initState() {
    super.initState();
    Colours.forProducts(Scope.read(context)).then((c) {
      if (mounted) setState(() => _colours = c);
    });
  }

  @override
  void dispose() {
    _page.dispose();
    super.dispose();
  }

  void _next() {
    HapticFeedback.selectionClick();
    setState(() => step++);
    _page.nextPage(duration: 450.ms, curve: A.ease);
  }

  void _back() {
    if (step == 0) return Navigator.of(context).pop();
    setState(() => step--);
    _page.previousPage(duration: 450.ms, curve: A.ease);
  }

  void _restart() {
    setState(() {
      step = 0;
      who = when = null;
      budget = null;
      colour = null;
      anyColour = false;
    });
    _page.animateToPage(0, duration: 500.ms, curve: A.ease);
  }

  /// Scores every piece against the answers and returns the best, with reasons.
  List<(Product, List<String>)> _results(AppState s) {
    final out = <(Product, double, List<String>)>[];
    final (lo, hi) = budgets[budget ?? 3];
    for (final p in s.products) {
      final why = <String>[];
      double score = 0;
      final fits = switch (who) {
        'The bride' => !p.isPair && (p.category == 'Lehengas' || p.category == 'Sarees'),
        'The groom' => p.category == 'Men',
        'The couple' => p.isPair,
        'A guest (her)' => !p.isPair && (p.category == 'Lehengas' || p.category == 'Sarees' || p.category == 'Kurta sets'),
        'A guest (him)' => p.category == 'Men',
        'A child' => p.category == 'Kids',
        _ => true,
      };
      if (!fits) continue;
      final guest = who?.startsWith('A guest') == true;
      if ((who == 'The bride' || who == 'The groom') && p.bridal) {
        score += 3;
        why.add(who == 'The bride' ? 'Bridal couture' : 'Groom couture');
      }
      if (guest && !p.bridal) score += 1.5;
      switch (when) {
        case 'The wedding day':
          if (p.bridal) score += 2;
        case 'Haldi or mehendi':
          if (!p.bridal) score += 1.5;
          if (p.town.contains('Jaipur') || p.town.contains('Chanderi') || p.town.contains('Kutch')) {
            score += 1.5;
            why.add('Light and bright for day ceremonies');
          }
        case 'Sangeet or reception':
          if (p.tag == 'New' || p.tag == 'Bestseller') {
            score += 1.5;
            why.add(p.tag == 'New' ? 'New on the loom' : 'A bestseller');
          }
          if (p.bridal) score += .5;
        case 'A festival':
          if (p.tag == 'Festive' || p.tag == 'Janmashtami') {
            score += 3;
            why.add('Made for festivals');
          } else if (!p.bridal) {
            score += 1;
          }
        case 'A gift':
          if (p.category == 'Sarees' || p.category == 'Kids') score += 1.5;
          if (p.inStock) {
            score += 1;
            why.add('Ready to ship');
          }
      }
      if (p.price >= lo && p.price <= hi) {
        score += 3;
        if (budget != 3) why.add('Within your budget');
      } else if (p.price > hi && p.price <= hi * 1.3) {
        score += .5;
      } else {
        score -= 3;
      }
      final c = _colours?[p.id];
      if (colour != null && c != null) {
        final d = Colours.distance(colour!, c);
        score += 3 * (1 - d);
        if (d < .3) why.add('In your colour');
      }
      out.add((p, score, why));
    }
    out.sort((a, b) => b.$2.compareTo(a.$2));
    return [for (final r in out.take(6)) (r.$1, r.$3)];
  }

  @override
  Widget build(BuildContext context) {
    final s = Scope.of(context);
    final money = s.money;
    final budgetLabels = [
      tr('Under {a}', {'a': money(50000)}),
      tr('{a} to {b}', {'a': money(50000), 'b': money(150000)}),
      tr('{a} to {b}', {'a': money(150000), 'b': money(300000)}),
      tr('No limit for this moment'),
    ];
    return Scaffold(
      appBar: AppBar(
        leading: IconButton(icon: const Icon(Icons.arrow_back), onPressed: _back, tooltip: tr('Back')),
        title: Text(tr('Style finder'), style: A.display(24)),
      ),
      body: Column(children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(20, 0, 20, 8),
          child: Row(children: [
            for (var i = 0; i < 5; i++)
              Expanded(
                child: AnimatedContainer(
                  duration: 400.ms,
                  height: 3,
                  margin: const EdgeInsets.symmetric(horizontal: 2),
                  color: i <= step ? A.zari : A.line,
                ),
              ),
          ]),
        ),
        Expanded(
          child: PageView(
            controller: _page,
            physics: const NeverScrollableScrollPhysics(),
            children: [
              _Question(
                n: 1,
                title: tr('Who are we dressing?'),
                children: [
                  for (final o in whoOpts)
                    _Choice(tr(o), selected: who == o, onTap: () {
                      setState(() => who = o);
                      _next();
                    }),
                ],
              ),
              _Question(
                n: 2,
                title: tr('For which moment?'),
                children: [
                  for (final o in whenOpts)
                    _Choice(tr(o), selected: when == o, onTap: () {
                      setState(() => when = o);
                      _next();
                    }),
                ],
              ),
              _Question(
                n: 3,
                title: tr('What would you like to spend?'),
                children: [
                  for (var i = 0; i < budgets.length; i++)
                    _Choice(budgetLabels[i], selected: budget == i, onTap: () {
                      setState(() => budget = i);
                      _next();
                    }),
                ],
              ),
              _Question(
                n: 4,
                title: tr('A colour you love?'),
                children: [
                  Wrap(spacing: 12, runSpacing: 12, children: [
                    for (final (name, c) in colourOpts)
                      Semantics(
                        button: true,
                        label: tr(name),
                        child: GestureDetector(
                          onTap: () {
                            setState(() {
                              colour = c;
                              anyColour = false;
                            });
                            _next();
                          },
                          child: Column(children: [
                            Container(width: 52, height: 52, decoration: BoxDecoration(color: c, shape: BoxShape.circle, border: Border.all(color: colour == c ? A.ink : A.line, width: colour == c ? 3 : 1))),
                            const SizedBox(height: 4),
                            Text(tr(name), style: A.body(12, color: A.mut)),
                          ]),
                        ),
                      ),
                  ]),
                  const SizedBox(height: 18),
                  _Choice(tr('Surprise me'), selected: anyColour, onTap: () {
                    setState(() {
                      colour = null;
                      anyColour = true;
                    });
                    _next();
                  }),
                ],
              ),
              _resultsPage(s),
            ],
          ),
        ),
      ]),
    );
  }

  Widget _resultsPage(AppState s) {
    if (step < 4) return const SizedBox();
    final res = _results(s);
    return ListView(padding: const EdgeInsets.fromLTRB(20, 14, 20, 130), children: [
      Eyebrow(tr('Chosen for you')),
      const SizedBox(height: 6),
      Text(res.isEmpty ? tr('Nothing fits all of that yet') : tr('Our picks'), style: A.display(34)).reveal(),
      const SizedBox(height: 6),
      Text(tr('Suggestions worked out on your phone from your answers. For a personal stylist, write to us on WhatsApp.'), style: A.body(13.5, color: A.mut)).reveal(i: 1),
      const SizedBox(height: 18),
      for (final (i, (p, why)) in res.indexed)
        Padding(
          padding: const EdgeInsets.only(bottom: 14),
          child: Pressable(
            onTap: () => openProduct(context, p, hero: 'sty-${p.id}'),
            child: Panel(
              padding: const EdgeInsets.all(10),
              child: Row(children: [
                ClipRRect(borderRadius: BorderRadius.circular(3), child: SizedBox(width: 92, height: 115, child: Hero(tag: 'sty-${p.id}', child: Photo(p.image, w: 256)))),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(p.townShort, style: A.body(11.5, color: A.zari)),
                    Text(p.name, style: A.display(19, height: 1.15), maxLines: 2, overflow: TextOverflow.ellipsis),
                    const SizedBox(height: 4),
                    Text(s.money(p.price), style: A.body(14, weight: FontWeight.w500)),
                    const SizedBox(height: 6),
                    Wrap(spacing: 6, runSpacing: 4, children: [
                      for (final w in why.take(2))
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
                          decoration: BoxDecoration(border: Border.all(color: A.zari.withValues(alpha: .5)), borderRadius: BorderRadius.circular(10)),
                          child: Text(tr(w), style: A.body(10.5, color: A.zariLight)),
                        ),
                    ]),
                  ]),
                ),
                WishButton(p, size: 36),
              ]),
            ),
          ),
        ).reveal(i: 2 + i),
      const SizedBox(height: 10),
      Row(children: [
        Expanded(child: Btn(tr('Start again'), style: BtnStyle.line, icon: Icons.refresh, onTap: _restart)),
        const SizedBox(width: 12),
        Expanded(child: Btn(tr('Ask a stylist'), icon: Icons.chat_outlined, onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const SupportScreen())))),
      ]),
    ]);
  }
}

class _Question extends StatelessWidget {
  final int n;
  final String title;
  final List<Widget> children;
  const _Question({required this.n, required this.title, required this.children});
  @override
  Widget build(BuildContext context) => ListView(padding: const EdgeInsets.fromLTRB(20, 20, 20, 130), children: [
        Eyebrow(tr('Question {n} of 4', {'n': n})),
        const SizedBox(height: 8),
        Text(title, style: A.display(36)).animate().fadeIn(duration: 400.ms).slideX(begin: .08, end: 0),
        const SizedBox(height: 24),
        for (final (i, c) in children.indexed) c.animate().fadeIn(delay: (60 * i).ms, duration: 350.ms).slideY(begin: .2, end: 0),
      ]);
}

class _Choice extends StatelessWidget {
  final String label;
  final bool selected;
  final VoidCallback onTap;
  const _Choice(this.label, {required this.selected, required this.onTap});
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(bottom: 10),
        child: Semantics(
          button: true,
          selected: selected,
          child: Pressable(
            onTap: onTap,
            child: AnimatedContainer(
              duration: 200.ms,
              padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 17),
              decoration: BoxDecoration(
                color: selected ? A.ink : A.surface,
                border: Border.all(color: selected ? A.ink : A.line),
                borderRadius: BorderRadius.circular(4),
              ),
              child: Row(children: [
                Expanded(child: Text(label, style: A.body(16, color: selected ? A.deep : A.ink))),
                Icon(Icons.arrow_forward, size: 18, color: selected ? A.deep : A.mut),
              ]),
            ),
          ),
        ),
      );
}

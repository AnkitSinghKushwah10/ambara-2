import 'dart:async';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_animate/flutter_animate.dart';
import '../api.dart';
import '../i18n.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets/liquid_hero.dart';
import '../widgets/ui.dart';
import 'help.dart';
import 'booking.dart';
import 'planner.dart';
import 'shell.dart';
import 'stories.dart';
import 'stylist.dart';
import 'tryon360.dart';
import 'support.dart';
import 'visual_search.dart';
import 'wishlist.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});
  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  final _scroll = ScrollController();
  double _offset = 0;

  @override
  void initState() {
    super.initState();
    _scroll.addListener(() => setState(() => _offset = _scroll.offset));
  }

  @override
  void dispose() {
    _scroll.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final s = Scope.of(context);
    if (s.site == null) {
      return Scaffold(
        body: s.loading
            ? const Center(child: CircularProgressIndicator())
            : Empty(
                icon: Icons.cloud_off_outlined,
                title: tr('The atelier is resting'),
                text: s.loadError ?? tr('We could not load the collection.'),
                action: Btn(tr('Try again'), onTap: s.load, expand: false),
              ),
      );
    }
    final site = s.site!;
    final singles = s.products.where((p) => !p.isPair).toList();
    final pairs = s.products.where((p) => p.isPair).toList();
    final bridal = singles.where((p) => p.bridal).toList();
    final cats = site.categories.where((c) => c.inNav).toList();
    final headerSolid = (_offset / 300).clamp(0.0, 1.0);

    return Scaffold(
      body: Stack(children: [
        RefreshIndicator(
          onRefresh: s.load,
          color: A.zari,
          backgroundColor: A.deep,
          child: CustomScrollView(controller: _scroll, slivers: [
            SliverToBoxAdapter(child: _Hero(offset: _offset, site: site)),
            SliverToBoxAdapter(child: _Announce(site.text('announce'))),
            if (s.offline)
              SliverToBoxAdapter(
                child: Container(
                  margin: const EdgeInsets.fromLTRB(20, 14, 20, 0),
                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                  decoration: BoxDecoration(color: A.surface, border: Border.all(color: A.zari.withValues(alpha: .4)), borderRadius: BorderRadius.circular(4)),
                  child: Row(children: [
                    const Icon(Icons.cloud_off_outlined, color: A.zari, size: 18),
                    const SizedBox(width: 10),
                    Expanded(child: Text(tr('You are offline. Showing the collection as it was when you last connected.'), style: A.body(13))),
                    TextButton(onPressed: s.load, child: Text(tr('Retry'), style: A.body(13, color: A.zari))),
                  ]),
                ),
              ),
            const SliverToBoxAdapter(child: SizedBox(height: 34)),
            SliverToBoxAdapter(child: SectionHead(tr('Explore'), tr('Shop by craft'), action: tr('All'), onAction: () => Shell.of(context)?.goShop())),
            SliverToBoxAdapter(
              child: SizedBox(
                height: 132,
                child: ListView.separated(
                  scrollDirection: Axis.horizontal,
                  padding: const EdgeInsets.symmetric(horizontal: 20),
                  itemCount: cats.length + 1,
                  separatorBuilder: (_, _) => const SizedBox(width: 16),
                  itemBuilder: (context, i) {
                    final name = i == 0 ? 'Bridal' : cats[i - 1].name;
                    final pick = i == 0 ? bridal.firstOrNull : singles.where((p) => p.category == name).firstOrNull;
                    return _CatBubble(name: name, image: pick?.image, onTap: () => Shell.of(context)?.goShop(name)).reveal(i: i);
                  },
                ),
              ),
            ),
            const SliverToBoxAdapter(child: SizedBox(height: 26)),
            SliverToBoxAdapter(child: SectionHead(tr('Atelier tools'), tr('Plan with us'))),
            const SliverToBoxAdapter(child: _Tools()),
            const SliverToBoxAdapter(child: SizedBox(height: 34)),
            SliverToBoxAdapter(child: SectionHead(tr('New on the loom'), site.text('shopTitle', tr('The couture edit')), action: tr('See all'), onAction: () => Shell.of(context)?.goShop())),
            SliverToBoxAdapter(
              child: SizedBox(
                height: 360,
                child: ListView.separated(
                  scrollDirection: Axis.horizontal,
                  padding: const EdgeInsets.symmetric(horizontal: 20),
                  itemCount: singles.take(10).length,
                  separatorBuilder: (_, _) => const SizedBox(width: 14),
                  itemBuilder: (_, i) => ProductCard(singles[i], width: 210, index: i, hero: 'home'),
                ),
              ),
            ),
            SliverToBoxAdapter(child: _BridalBanner(p: bridal.firstOrNull)),
            if (pairs.isNotEmpty) ...[
              SliverToBoxAdapter(child: SectionHead(tr('For the two of you'), site.text('jodiTitle', tr('The Jodi edit')), action: tr('All pairs'), onAction: () => Shell.of(context)?.goShop(tr('Pairs')))),
              SliverToBoxAdapter(
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(20, 0, 20, 18),
                  child: Text(site.text('jodiText'), style: A.body(15, color: A.mut)).reveal(),
                ),
              ),
              SliverToBoxAdapter(child: _JodiCarousel(pairs: pairs)),
            ],
            SliverToBoxAdapter(child: _Manifesto(site.text('manifesto'))),
            SliverToBoxAdapter(child: _Promises(site)),
            SliverToBoxAdapter(child: _Story(site, image: singles.where((p) => p.town.startsWith('Chanderi')).firstOrNull?.image ?? singles.lastOrNull?.image)),
            const SliverToBoxAdapter(child: SizedBox(height: 30)),
            SliverToBoxAdapter(child: SectionHead(tr('Weaver stories'), tr('Meet the crafts'))),
            const SliverToBoxAdapter(child: StoriesCarousel()),
            SliverToBoxAdapter(child: _Join(site)),
            SliverToBoxAdapter(child: _Footer(site)),
            const SliverToBoxAdapter(child: SizedBox(height: 120)),
          ]),
        ),
        // Header fades in from transparent as you scroll past the hero.
        Positioned(
          top: 0,
          left: 0,
          right: 0,
          child: IgnorePointer(
            ignoring: headerSolid < .5,
            child: Opacity(
              opacity: headerSolid,
              child: Container(
                color: A.night.withValues(alpha: .94),
                padding: EdgeInsets.only(top: MediaQuery.paddingOf(context).top),
                height: MediaQuery.paddingOf(context).top + 54,
                alignment: Alignment.center,
                child: Text('AMBARA', style: A.display(22, spacing: 8)),
              ),
            ),
          ),
        ),
      ]),
    );
  }
}

/// Shortcuts to the planning tools.
class _Tools extends StatelessWidget {
  const _Tools();
  @override
  Widget build(BuildContext context) {
    final s = Scope.of(context);
    void push(Widget w) => Navigator.of(context).push(MaterialPageRoute(builder: (_) => w));
    final tools = [
      (Icons.auto_awesome, tr('Style finder'), tr('Four questions, our picks'), () => push(const StylistScreen())),
      (Icons.threesixty, tr('360° try-on'), tr('Turn around in a piece'), () => push(const TryOn360Screen())),
      (Icons.event_available_outlined, tr('Meet a stylist'), tr('In store or on video'), () => push(const BookingScreen())),
      (Icons.palette_outlined, tr('Search by colour'), tr('From a photo or a swatch'), () => push(const VisualSearchScreen())),
      (Icons.event_note_outlined, tr('Wedding planner'), s.planCount == 0 ? tr('A look for every ceremony') : (s.planCount == 1 ? tr('1 look planned') : tr('{n} looks planned', {'n': s.planCount})), () => push(const PlannerScreen())),
      (Icons.favorite_border, tr('Wishlist'), s.wish.isEmpty ? tr('Save and share with family') : (s.wish.length == 1 ? tr('1 piece saved') : tr('{n} pieces saved', {'n': s.wish.length})), () => push(const WishlistScreen())),
      (Icons.support_agent, tr('Talk to us'), tr('WhatsApp, email, returns'), () => push(const SupportScreen())),
    ];
    return SizedBox(
      height: 150,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: 20),
        itemCount: tools.length,
        separatorBuilder: (_, _) => const SizedBox(width: 12),
        itemBuilder: (_, i) {
          final t = tools[i];
          return Semantics(
            button: true,
            label: '${t.$2}, ${t.$3}',
            excludeSemantics: true,
            child: Pressable(
              onTap: t.$4,
              child: Container(
                width: 150,
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(6),
                  border: Border.all(color: A.zari.withValues(alpha: .28)),
                  gradient: const LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [A.deep2, A.deep]),
                ),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Container(
                    width: 40,
                    height: 40,
                    decoration: BoxDecoration(shape: BoxShape.circle, color: A.zari.withValues(alpha: .14)),
                    child: Icon(t.$1, color: A.zari, size: 21),
                  ),
                  const Spacer(),
                  Text(t.$2, style: A.display(19, height: 1.1), maxLines: 2),
                  const SizedBox(height: 3),
                  Text(t.$3, style: A.body(11.5, color: A.mut, height: 1.3), maxLines: 2, overflow: TextOverflow.ellipsis),
                ]),
              ),
            ),
          ).reveal(i: i);
        },
      ),
    );
  }
}

class _Hero extends StatefulWidget {
  final double offset;
  final Site site;
  const _Hero({required this.offset, required this.site});
  @override
  State<_Hero> createState() => _HeroState();
}

class _HeroState extends State<_Hero> {
  static const _slides = ['img/ai/hero1.jpg', 'img/ai/hero2.jpg', 'img/ai/hero3.jpg'];
  // Where the people stand in each photo, as a share of its width (the photos are 16:9).
  static const _focus = [0.75, 0.74, 0.76];
  static const _photoAspect = 1536 / 864;

  /// Shifts a cover-fitted wide photo so its subject sits in the middle of a tall screen.
  static Alignment _align(double focus, Size box) {
    final visible = (box.width / box.height) / _photoAspect; // share of the photo width on screen
    if (visible >= 1) return Alignment.center;
    final left = (focus - visible / 2).clamp(0.0, 1 - visible);
    return Alignment(2 * left / (1 - visible) - 1, 0);
  }
  int _i = 0;
  Timer? _t;

  @override
  void initState() {
    super.initState();
    _t = Timer.periodic(const Duration(seconds: 6), (_) => setState(() => _i = (_i + 1) % _slides.length));
  }

  @override
  void dispose() {
    _t?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final h = MediaQuery.sizeOf(context).height * .78;
    final tag = widget.site.text('heroTag', tr('Woven slowly. Worn forever.'));
    final parts = tag.split('. ');
    return SizedBox(
      height: h,
      child: Stack(fit: StackFit.expand, children: [
        // Parallax photo with a slow Ken Burns zoom; slides cross-fade.
        Transform.translate(
          offset: Offset(0, widget.offset * .45),
          child: LiquidHero(
            slides: _slides,
            focus: _focus,
            onSlide: (i) {
              _t?.cancel(); // the liquid wipe now sets the pace
              if (mounted) setState(() => _i = i);
            },
            fallback: AnimatedSwitcher(
              duration: 1400.ms,
              child: SizedBox.expand(
                key: ValueKey(_i),
                child: Photo(_slides[_i], w: 1080, alignment: _align(_focus[_i], Size(MediaQuery.sizeOf(context).width, h))).animate().scale(begin: const Offset(1.12, 1.12), end: const Offset(1, 1), duration: 7.seconds, curve: Curves.easeOut),
              ),
            ),
          ),
        ),
        const DecoratedBox(
          decoration: BoxDecoration(
            gradient: LinearGradient(
              begin: Alignment.topCenter,
              end: Alignment.bottomCenter,
              colors: [Color(0x8814122A), Color(0x0014122A), Color(0x6614122A), A.night],
              stops: [0, .3, .65, 1],
            ),
          ),
        ),
        Positioned(right: -120, top: -60, child: Opacity(opacity: (1 - widget.offset / 400).clamp(0, 1), child: const Mandala(size: 380, opacity: .22))),
        SafeArea(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(22, 10, 22, 26),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Stack(alignment: Alignment.center, children: [
                Center(
                  child: Column(children: [
                    Text('AMBARA', style: A.display(26, spacing: 11)),
                    Text('अम्बर', style: A.deva(13)),
                  ]),
                ),
                const Align(alignment: Alignment.centerRight, child: LanguageButton()),
              ]).animate().fadeIn(duration: 900.ms),
              const Spacer(),
              Eyebrow(tr('Couture · Handwoven in India')).animate().fadeIn(delay: 200.ms, duration: 700.ms).moveX(begin: -16, end: 0),
              const SizedBox(height: 12),
              for (var i = 0; i < parts.length; i++)
                FittedBox(
                  fit: BoxFit.scaleDown,
                  alignment: Alignment.centerLeft,
                  child: Text(
                    i < parts.length - 1 ? '${parts[i]}.' : parts[i],
                    maxLines: 1,
                    style: A.display(48, color: i == 0 ? A.ink : A.zariLight, height: 1),
                  ),
                ).animate().fadeIn(delay: (350 + i * 180).ms, duration: 800.ms).moveY(begin: 30, end: 0, curve: A.ease, duration: 900.ms),
              const SizedBox(height: 14),
              Text(widget.site.text('heroText'), style: A.body(15, color: const Color(0xFFDDD6C8)), maxLines: 3)
                  .animate()
                  .fadeIn(delay: 800.ms, duration: 800.ms),
              const SizedBox(height: 22),
              Row(children: [
                Expanded(child: Btn(tr('Shop the edit'), onTap: () => Shell.of(context)?.goShop())),
                const SizedBox(width: 12),
                Expanded(child: Btn(tr('Bridal'), style: BtnStyle.line, onTap: () => Shell.of(context)?.goShop('Bridal'))),
              ]).animate().fadeIn(delay: 1000.ms, duration: 700.ms).moveY(begin: 20, end: 0),
              const SizedBox(height: 18),
              Row(mainAxisAlignment: MainAxisAlignment.center, children: [
                for (var i = 0; i < _slides.length; i++)
                  AnimatedContainer(
                    duration: 400.ms,
                    margin: const EdgeInsets.symmetric(horizontal: 3),
                    width: i == _i ? 26 : 8,
                    height: 3,
                    color: i == _i ? A.zari : A.ink.withValues(alpha: .35),
                  ),
              ]),
            ]),
          ),
        ),
      ]),
    );
  }
}

class _Announce extends StatelessWidget {
  final String text;
  const _Announce(this.text);
  @override
  Widget build(BuildContext context) {
    if (text.isEmpty) return const SizedBox.shrink();
    return Container(
      margin: const EdgeInsets.fromLTRB(20, 8, 20, 0),
      padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 14),
      decoration: BoxDecoration(border: Border.symmetric(horizontal: BorderSide(color: A.zari.withValues(alpha: .35)))),
      child: Row(children: [
        const Icon(Icons.local_shipping_outlined, color: A.zari, size: 18),
        const SizedBox(width: 10),
        Expanded(child: Text(text, style: A.body(12.5, color: A.zari, spacing: .6))),
      ]),
    ).reveal();
  }
}

class _CatBubble extends StatelessWidget {
  final String name;
  final String? image;
  final VoidCallback onTap;
  const _CatBubble({required this.name, this.image, required this.onTap});
  @override
  Widget build(BuildContext context) => Pressable(
        onTap: onTap,
        child: SizedBox(
          width: 86,
          child: Column(children: [
            Container(
              width: 86,
              height: 86,
              padding: const EdgeInsets.all(3),
              decoration: BoxDecoration(shape: BoxShape.circle, border: Border.all(color: A.zari.withValues(alpha: .7))),
              child: ClipOval(child: Photo(image, w: 256)),
            ),
            const SizedBox(height: 8),
            Text(tr(name), style: A.body(13, spacing: .3), maxLines: 1, overflow: TextOverflow.ellipsis),
          ]),
        ),
      );
}

class _BridalBanner extends StatelessWidget {
  final Product? p;
  const _BridalBanner({this.p});
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.fromLTRB(20, 34, 20, 40),
        child: Pressable(
          onTap: () => Shell.of(context)?.goShop('Bridal'),
          child: ClipRRect(
            borderRadius: BorderRadius.circular(4),
            child: SizedBox(
              height: 420,
              child: Stack(fit: StackFit.expand, children: [
                Photo(p?.image, w: 1080),
                const DecoratedBox(decoration: BoxDecoration(gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [Color(0x0014122A), Color(0xEE14122A)], stops: [.35, 1]))),
                Positioned(right: -80, bottom: -80, child: const Mandala(size: 260, opacity: .25)),
                Padding(
                  padding: const EdgeInsets.all(22),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisAlignment: MainAxisAlignment.end, children: [
                    Eyebrow(tr('The bridal salon')),
                    const SizedBox(height: 8),
                    Text('For the most important\nday of all', style: A.display(36)),
                    const SizedBox(height: 10),
                    Text(tr('Zardozi, real zari and Banarasi brocade, woven over weeks.'), style: A.body(14, color: const Color(0xFFDDD6C8))),
                    const SizedBox(height: 16),
                    Row(children: [
                      Text(tr('EXPLORE BRIDAL'), style: A.body(12.5, color: A.zari, spacing: 2, weight: FontWeight.w500)),
                      const SizedBox(width: 8),
                      const Icon(Icons.arrow_forward, color: A.zari, size: 18),
                    ]),
                  ]),
                ),
              ]),
            ),
          ),
        ).reveal(),
      );
}

class _JodiCarousel extends StatefulWidget {
  final List<Product> pairs;
  const _JodiCarousel({required this.pairs});
  @override
  State<_JodiCarousel> createState() => _JodiCarouselState();
}

class _JodiCarouselState extends State<_JodiCarousel> {
  final _pc = PageController(viewportFraction: .82);
  double _page = 0;
  @override
  void initState() {
    super.initState();
    _pc.addListener(() => setState(() => _page = _pc.page ?? 0));
  }

  @override
  void dispose() {
    _pc.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final s = Scope.of(context);
    return SizedBox(
      height: 470,
      child: PageView.builder(
        controller: _pc,
        itemCount: widget.pairs.length,
        itemBuilder: (context, i) {
          final p = widget.pairs[i];
          final d = (_page - i).abs().clamp(0.0, 1.0);
          return Transform.scale(
            scale: 1 - d * .08,
            child: Opacity(
              opacity: 1 - d * .35,
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 7),
                child: Pressable(
                  onTap: () => openProduct(context, p, hero: 'jodi-${p.id}'),
                  child: ClipRRect(
                    borderRadius: BorderRadius.circular(4),
                    child: Stack(fit: StackFit.expand, children: [
                      // Inner parallax: the photo drifts against the swipe.
                      Transform.translate(offset: Offset((_page - i) * 60, 0), child: Transform.scale(scale: 1.2, child: Hero(tag: 'jodi-${p.id}', child: Photo(p.image)))),
                      const DecoratedBox(decoration: BoxDecoration(gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [Color(0x0014122A), Color(0xF014122A)], stops: [.45, 1]))),
                      Padding(
                        padding: const EdgeInsets.all(20),
                        child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisAlignment: MainAxisAlignment.end, children: [
                          Text((p.details['dv'] ?? '').toString(), style: A.deva(15)),
                          const SizedBox(height: 4),
                          Text(p.name, style: A.display(30)),
                          const SizedBox(height: 6),
                          Text(p.description, style: A.body(13.5, color: const Color(0xFFDDD6C8)), maxLines: 2, overflow: TextOverflow.ellipsis),
                          const SizedBox(height: 12),
                          Row(children: [
                            Text(s.money(p.price), style: A.body(16, weight: FontWeight.w500)),
                            Text('  ${tr('for the pair')}', style: A.body(12.5, color: A.mut)),
                            const Spacer(),
                            QuickAdd(p),
                          ]),
                        ]),
                      ),
                    ]),
                  ),
                ),
              ),
            ),
          );
        },
      ),
    );
  }
}

class _Manifesto extends StatelessWidget {
  final String text;
  const _Manifesto(this.text);
  @override
  Widget build(BuildContext context) => Container(
        margin: const EdgeInsets.only(top: 48),
        padding: const EdgeInsets.fromLTRB(26, 56, 26, 56),
        decoration: const BoxDecoration(gradient: A.heroGradient),
        child: Stack(clipBehavior: Clip.none, alignment: Alignment.center, children: [
          const Mandala(size: 340, opacity: .12),
          Column(children: [
            const ZariRule(),
            const SizedBox(height: 22),
            Text(text, style: A.display(26, height: 1.35), textAlign: TextAlign.center).reveal(),
            const SizedBox(height: 22),
            Text(tr('— The Ambara atelier'), style: A.body(13, color: A.zari, spacing: 1.2)),
          ]),
        ]),
      );
}

class _Promises extends StatelessWidget {
  final Site site;
  const _Promises(this.site);
  static const _icons = [Icons.auto_awesome_outlined, Icons.verified_outlined, Icons.local_shipping_outlined, Icons.swap_horiz];
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.fromLTRB(20, 44, 20, 10),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Eyebrow(tr('The Ambara promise')),
          const SizedBox(height: 18),
          GridView.count(
            crossAxisCount: 2,
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            mainAxisSpacing: 14,
            crossAxisSpacing: 14,
            childAspectRatio: .86,
            children: [
              for (var i = 1; i <= 4; i++)
                Panel(
                  padding: const EdgeInsets.all(16),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Icon(_icons[i - 1], color: A.zari, size: 26),
                    const SizedBox(height: 12),
                    Text(site.text('promise${i}Title'), style: A.display(21, height: 1.1)),
                    const SizedBox(height: 6),
                    Expanded(child: Text(site.text('promise${i}Text'), style: A.body(13, color: A.mut, height: 1.45), overflow: TextOverflow.fade)),
                  ]),
                ).reveal(i: i),
            ],
          ),
        ]),
      );
}

class _Story extends StatelessWidget {
  final Site site;
  final String? image;
  const _Story(this.site, {this.image});
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.fromLTRB(20, 40, 20, 10),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          ClipRRect(borderRadius: BorderRadius.circular(4), child: AspectRatio(aspectRatio: 4 / 3, child: Photo(image, w: 1080))).reveal(),
          const SizedBox(height: 22),
          Eyebrow(tr('From the looms')),
          const SizedBox(height: 8),
          Text(site.text('storyTitle', tr('The Chanderi promise')), style: A.display(34)).reveal(),
          const SizedBox(height: 12),
          Text(site.text('storyText1'), style: A.body(15, color: A.mut)).reveal(i: 1),
          const SizedBox(height: 10),
          Text(site.text('storyText2'), style: A.body(15, color: A.mut)).reveal(i: 2),
        ]),
      );
}

class _Join extends StatefulWidget {
  final Site site;
  const _Join(this.site);
  @override
  State<_Join> createState() => _JoinState();
}

class _JoinState extends State<_Join> {
  final _email = TextEditingController();
  bool _busy = false, _done = false;

  Future<void> _go() async {
    setState(() => _busy = true);
    try {
      await Scope.read(context).api.call('/subscribe', method: 'POST', body: {'email': _email.text.trim()});
      setState(() => _done = true);
    } on ApiError catch (e) {
      if (mounted) toast(context, e.message, error: true);
    }
    if (mounted) setState(() => _busy = false);
  }

  @override
  Widget build(BuildContext context) => Container(
        margin: const EdgeInsets.fromLTRB(20, 48, 20, 0),
        padding: const EdgeInsets.all(24),
        decoration: BoxDecoration(border: Border.all(color: A.zari.withValues(alpha: .4)), color: A.deep),
        child: AnimatedSize(
          duration: 400.ms,
          curve: A.ease,
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(widget.site.text('joinTitle', tr('Join the Ambara circle')), style: A.display(30)),
            const SizedBox(height: 8),
            Text(widget.site.text('joinText'), style: A.body(14, color: A.mut)),
            const SizedBox(height: 18),
            if (_done)
              Row(children: [
                const Icon(Icons.check_circle, color: A.ok),
                const SizedBox(width: 10),
                Expanded(child: Text(tr('Welcome to the circle. Watch your inbox.'), style: A.body(15))),
              ]).animate().fadeIn().scale(begin: const Offset(.9, .9))
            else ...[
              TextField(controller: _email, keyboardType: TextInputType.emailAddress, decoration: InputDecoration(labelText: tr('Your email'))),
              const SizedBox(height: 12),
              Btn(tr('Join'), onTap: _go, busy: _busy),
            ],
          ]),
        ),
      ).reveal();
}

class _Footer extends StatelessWidget {
  final Site site;
  const _Footer(this.site);
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.fromLTRB(20, 48, 20, 0),
        child: Column(children: [
          Text('AMBARA', style: A.display(26, spacing: 11)),
          Text('अम्बर', style: A.deva(13)),
          const SizedBox(height: 14),
          Text(site.text('footerAbout'), style: A.body(13, color: A.mut), textAlign: TextAlign.center),
          const SizedBox(height: 18),
          Wrap(alignment: WrapAlignment.center, spacing: 6, runSpacing: 4, children: [
            for (final p in site.pages)
              TextButton(
                onPressed: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => HelpScreen(slug: p['slug'], title: p['title']))),
                child: Text(tr(p['title']), style: A.body(13, color: A.ink)),
              ),
          ]),
          const SizedBox(height: 10),
          Text('${site.text('contactEmail')}   ·   ${site.text('contactPhone')}', style: A.body(12, color: A.mut)),
        ]),
      );
}

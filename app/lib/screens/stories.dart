import 'package:material_ui/material_ui.dart';
import '../i18n.dart';
import '../state.dart';
import '../stories.dart';
import '../theme.dart';
import '../widgets/ui.dart';

/// A row of story cards, one for each weaving town that has pieces in the shop.
class StoriesCarousel extends StatelessWidget {
  const StoriesCarousel({super.key});
  @override
  Widget build(BuildContext context) {
    final s = Scope.of(context);
    final list = [for (final st in stories) if (st.pieces(s.products).isNotEmpty) st];
    return SizedBox(
      height: 300,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: 20),
        itemCount: list.length,
        separatorBuilder: (_, _) => const SizedBox(width: 14),
        itemBuilder: (context, i) => StoryCard(list[i], width: 220).reveal(i: i),
      ),
    );
  }
}

class StoryCard extends StatelessWidget {
  final WeaverStory story;
  final double? width;
  final double height;
  const StoryCard(this.story, {super.key, this.width, this.height = 300});
  @override
  Widget build(BuildContext context) {
    final s = Scope.of(context);
    final img = story.pieces(s.products).where((p) => !p.isPair).firstOrNull?.image ?? story.pieces(s.products).firstOrNull?.image;
    return Semantics(
      button: true,
      label: '${tr(story.craft)}, ${story.town}',
      child: Pressable(
        onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => StoryScreen(story))),
        child: SizedBox(
          width: width,
          height: height,
          child: ClipRRect(
            borderRadius: BorderRadius.circular(4),
            child: Stack(fit: StackFit.expand, children: [
              Hero(tag: 'story-${story.town}', child: Photo(img, w: 640)),
              const DecoratedBox(decoration: BoxDecoration(gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [Color(0x0014122A), Color(0xE614122A)], stops: [.35, 1]))),
              Positioned(
                left: 16,
                right: 16,
                bottom: 16,
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(story.deva, style: A.deva(15)),
                  Text(story.town, style: A.display(28)),
                  const SizedBox(height: 2),
                  Text(tr(story.craft), style: A.body(13, color: const Color(0xFFDDD6C8))),
                ]),
              ),
            ]),
          ),
        ),
      ),
    );
  }
}

/// One town's story, with the pieces woven there.
class StoryScreen extends StatelessWidget {
  final WeaverStory story;
  const StoryScreen(this.story, {super.key});
  @override
  Widget build(BuildContext context) {
    final s = Scope.of(context);
    final pieces = story.pieces(s.products);
    final img = pieces.where((p) => !p.isPair).firstOrNull?.image ?? pieces.firstOrNull?.image;
    final h = MediaQuery.sizeOf(context).height;
    return Scaffold(
      body: CustomScrollView(slivers: [
        SliverAppBar(
          expandedHeight: h * .5,
          pinned: true,
          backgroundColor: A.night,
          flexibleSpace: FlexibleSpaceBar(
            title: Text(story.town, style: A.display(22)),
            background: Stack(fit: StackFit.expand, children: [
              Hero(tag: 'story-${story.town}', child: Photo(img, w: 1080)),
              const DecoratedBox(decoration: BoxDecoration(gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [Color(0x0014122A), A.night], stops: [.5, 1]))),
            ]),
          ),
        ),
        SliverPadding(
          padding: const EdgeInsets.fromLTRB(22, 18, 22, 0),
          sliver: SliverList.list(children: [
            Eyebrow(tr('Weaver stories')),
            const SizedBox(height: 8),
            Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
              Flexible(child: Text(tr(story.craft), style: A.display(36))),
              const SizedBox(width: 10),
              Padding(padding: const EdgeInsets.only(bottom: 6), child: Text(story.deva, style: A.deva(18))),
            ]).reveal(),
            const SizedBox(height: 14),
            const Align(alignment: Alignment.centerLeft, child: ZariRule(width: 30)),
            const SizedBox(height: 20),
            for (final (i, p) in story.paras.indexed)
              Padding(padding: const EdgeInsets.only(bottom: 16), child: Text(tr(p), style: A.body(16.5, height: 1.75)).reveal(i: i + 1)),
            const SizedBox(height: 18),
          ]),
        ),
        if (pieces.isNotEmpty) ...[
          SliverToBoxAdapter(child: SectionHead(tr('Woven in {town}', {'town': story.town}), pieces.length == 1 ? tr('1 piece') : tr('{n} pieces', {'n': pieces.length}))),
          SliverToBoxAdapter(
            child: SizedBox(
              height: 360,
              child: ListView.separated(
                scrollDirection: Axis.horizontal,
                padding: const EdgeInsets.symmetric(horizontal: 20),
                itemCount: pieces.length,
                separatorBuilder: (_, _) => const SizedBox(width: 14),
                itemBuilder: (_, i) => ProductCard(pieces[i], width: 200, index: i, hero: 'story-${story.town}-p'),
              ),
            ),
          ),
        ],
        const SliverToBoxAdapter(child: SizedBox(height: 130)),
      ]),
    );
  }
}

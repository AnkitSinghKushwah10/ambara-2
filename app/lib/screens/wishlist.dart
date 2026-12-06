import 'package:material_ui/material_ui.dart';
import 'package:share_plus/share_plus.dart';
import '../i18n.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets/ui.dart';
import 'planner.dart';
import 'shell.dart';

/// Saved pieces, with a way to send the list to family on WhatsApp or anywhere else.
class WishlistScreen extends StatelessWidget {
  const WishlistScreen({super.key});

  static Future<void> share(BuildContext context) async {
    final s = Scope.read(context);
    final lines = [
      tr('My Ambara wishlist'),
      '',
      for (final p in s.wishProducts) '• ${p.name}, ${s.money(p.price)}\n  ${productLink(p)}',
    ];
    final box = context.findRenderObject() as RenderBox?;
    await SharePlus.instance.share(ShareParams(
      text: lines.join('\n'),
      subject: tr('My Ambara wishlist'),
      sharePositionOrigin: box == null ? null : box.localToGlobal(Offset.zero) & box.size,
    ));
  }

  @override
  Widget build(BuildContext context) {
    final s = Scope.of(context);
    final items = s.wishProducts;
    return Scaffold(
      appBar: AppBar(
        title: Text(tr('Wishlist'), style: A.display(24)),
        actions: [
          if (items.isNotEmpty)
            Builder(
              builder: (c) => IconButton(
                tooltip: tr('Share wishlist'),
                icon: const Icon(Icons.ios_share, color: A.zari),
                onPressed: () => share(c),
              ),
            ),
        ],
      ),
      body: items.isEmpty
          ? Empty(
              icon: Icons.favorite_border,
              title: tr('Nothing saved yet'),
              text: tr('Tap the heart on any piece to keep it here, then share the list with family.'),
              action: Btn(tr('Explore the collection'), expand: false, onTap: () {
                Navigator.of(context).pop();
                Shell.of(context)?.goShop();
              }),
            )
          : CustomScrollView(slivers: [
              SliverToBoxAdapter(
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(20, 4, 20, 18),
                  child: Row(children: [
                    Expanded(child: Text(items.length == 1 ? tr('1 piece saved') : tr('{n} pieces saved', {'n': items.length}), style: A.body(14, color: A.mut))),
                    TextButton.icon(
                      onPressed: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const PlannerScreen())),
                      icon: const Icon(Icons.event_note_outlined, size: 18, color: A.zari),
                      label: Text(tr('Plan the wedding looks'), style: A.body(13, color: A.zari)),
                    ),
                  ]),
                ),
              ),
              SliverPadding(
                padding: const EdgeInsets.symmetric(horizontal: 20),
                sliver: SliverGrid.builder(
                  gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(crossAxisCount: 2, mainAxisSpacing: 22, crossAxisSpacing: 14, childAspectRatio: .5),
                  itemCount: items.length,
                  itemBuilder: (_, i) => ProductCard(items[i], index: i, hero: 'wish'),
                ),
              ),
              SliverToBoxAdapter(
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(20, 30, 20, 130),
                  child: Builder(builder: (c) => Btn(tr('Send to family'), icon: Icons.ios_share, style: BtnStyle.line, onTap: () => share(c))),
                ),
              ),
            ]),
    );
  }
}

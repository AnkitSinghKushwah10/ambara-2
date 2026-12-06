import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:image_picker/image_picker.dart';
import '../api.dart';
import '../colours.dart';
import '../i18n.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets/ui.dart';

/// Find pieces by colour: from a photo (a fabric swatch, a screenshot, an
/// inspiration picture) or by tapping a colour. Runs on the phone.
class VisualSearchScreen extends StatefulWidget {
  const VisualSearchScreen({super.key});
  @override
  State<VisualSearchScreen> createState() => _VisualSearchScreenState();
}

class _VisualSearchScreenState extends State<VisualSearchScreen> {
  static const palette = [
    Color(0xFFC8364E), Color(0xFF7A1F2B), Color(0xFFE07A3F), Color(0xFFD4A537), Color(0xFF5F8F4E),
    Color(0xFF2F8A86), Color(0xFF3557B7), Color(0xFF6B3FA0), Color(0xFFD9679B), Color(0xFFF1E9DA),
  ];
  Uint8List? _photo;
  Color? _colour;
  Map<String, Color>? _index;
  int _done = 0, _all = 0;
  bool _reading = false;

  @override
  void initState() {
    super.initState();
    _buildIndex();
  }

  Future<void> _buildIndex() async {
    final idx = await Colours.forProducts(Scope.read(context), progress: (d, a) {
      if (mounted) {
        setState(() {
          _done = d;
          _all = a;
        });
      }
    });
    if (mounted) setState(() => _index = idx);
  }

  Future<void> _pick(ImageSource src) async {
    try {
      final f = await ImagePicker().pickImage(source: src, maxWidth: 800, imageQuality: 85);
      if (f == null) return;
      setState(() => _reading = true);
      final bytes = await f.readAsBytes();
      final c = await Colours.dominant(bytes);
      HapticFeedback.lightImpact();
      setState(() {
        _photo = bytes;
        _colour = c;
        _reading = false;
      });
      if (c == null && mounted) toast(context, tr('We could not read a colour from that photo.'), error: true);
    } on PlatformException {
      setState(() => _reading = false);
      if (mounted) toast(context, src == ImageSource.camera ? tr('The camera is not available.') : tr('Could not open your photos.'), error: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = Scope.of(context);
    final results = <(Product, double)>[];
    if (_colour != null && _index != null) {
      for (final p in s.products) {
        final c = _index![p.id];
        if (c != null) results.add((p, Colours.distance(_colour!, c)));
      }
      results.sort((a, b) => a.$2.compareTo(b.$2));
    }
    final top = results.take(10).where((r) => r.$2 < .6).toList();

    return Scaffold(
      appBar: AppBar(title: Text(tr('Search by colour'), style: A.display(24))),
      body: CustomScrollView(slivers: [
        SliverPadding(
          padding: const EdgeInsets.fromLTRB(20, 4, 20, 0),
          sliver: SliverList.list(children: [
            Text(tr('Show us a colour'), style: A.display(34)).reveal(),
            const SizedBox(height: 6),
            Text(tr('Take a photo of a fabric, an invitation or a picture you love. We find pieces in the same colour.'), style: A.body(14.5, color: A.mut)).reveal(i: 1),
            const SizedBox(height: 18),
            Row(children: [
              Expanded(child: Btn(tr('Camera'), icon: Icons.photo_camera_outlined, onTap: () => _pick(ImageSource.camera))),
              const SizedBox(width: 12),
              Expanded(child: Btn(tr('Photos'), icon: Icons.photo_library_outlined, style: BtnStyle.line, onTap: () => _pick(ImageSource.gallery))),
            ]).reveal(i: 2),
            const SizedBox(height: 18),
            Text(tr('Or tap a colour'), style: A.body(13, color: A.mut)),
            const SizedBox(height: 10),
            Wrap(spacing: 10, runSpacing: 10, children: [
              for (final c in palette)
                Semantics(
                  button: true,
                  selected: _colour == c && _photo == null,
                  label: tr(Colours.name(c)),
                  child: GestureDetector(
                    onTap: () {
                      HapticFeedback.selectionClick();
                      setState(() {
                        _photo = null;
                        _colour = c;
                      });
                    },
                    child: AnimatedContainer(
                      duration: 200.ms,
                      width: 40,
                      height: 40,
                      decoration: BoxDecoration(
                        color: c,
                        shape: BoxShape.circle,
                        border: Border.all(color: _colour == c && _photo == null ? A.ink : A.line, width: _colour == c && _photo == null ? 3 : 1),
                      ),
                    ),
                  ),
                ),
            ]),
            const SizedBox(height: 22),
            if (_reading) const Center(child: Padding(padding: EdgeInsets.all(20), child: CircularProgressIndicator())),
            if (_colour != null)
              Panel(
                padding: const EdgeInsets.all(12),
                child: Row(children: [
                  if (_photo != null) ...[
                    ClipRRect(borderRadius: BorderRadius.circular(3), child: Image.memory(_photo!, width: 64, height: 64, fit: BoxFit.cover)),
                    const SizedBox(width: 12),
                  ],
                  Container(width: 36, height: 36, decoration: BoxDecoration(color: _colour, shape: BoxShape.circle, border: Border.all(color: A.line))),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text(tr('Main colour'), style: A.body(12, color: A.mut)),
                      Text(tr(Colours.name(_colour!)), style: A.display(22)),
                    ]),
                  ),
                ]),
              ).animate().fadeIn(duration: 300.ms).slideY(begin: .2, end: 0),
            const SizedBox(height: 18),
            if (_index == null)
              Row(children: [
                const SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2)),
                const SizedBox(width: 10),
                Text(tr('Reading the colours of the collection… {d} of {n}', {'d': _done, 'n': _all}), style: A.body(12.5, color: A.mut)),
              ]),
            if (_colour != null && _index != null) ...[
              Text(top.isEmpty ? tr('Nothing close to this colour yet.') : tr('Closest matches'), style: A.display(24)),
              const SizedBox(height: 14),
            ],
          ]),
        ),
        if (top.isNotEmpty)
          SliverPadding(
            padding: const EdgeInsets.symmetric(horizontal: 20),
            sliver: SliverGrid.builder(
              gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(crossAxisCount: 2, mainAxisSpacing: 22, crossAxisSpacing: 14, childAspectRatio: .5),
              itemCount: top.length,
              itemBuilder: (_, i) => Stack(children: [
                ProductCard(top[i].$1, index: i, hero: 'vs'),
                Positioned(
                  left: 10,
                  top: top[i].$1.tag != null ? 38 : 10,
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 3),
                    decoration: BoxDecoration(color: A.night.withValues(alpha: .8), borderRadius: BorderRadius.circular(10)),
                    child: Text(tr('{n}% match', {'n': ((1 - top[i].$2) * 100).round()}), style: A.body(10.5, color: A.zari)),
                  ),
                ),
              ]),
            ),
          ),
        SliverToBoxAdapter(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(20, 24, 20, 130),
            child: Text(tr('Matching happens on your phone by colour only. Your photo is not uploaded.'), style: A.body(12, color: A.mut), textAlign: TextAlign.center),
          ),
        ),
      ]),
    );
  }
}

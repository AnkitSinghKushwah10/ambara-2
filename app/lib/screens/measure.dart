import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:flutter_animate/flutter_animate.dart';
import '../api.dart';
import '../i18n.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets/ui.dart';

/// Size charts in inches (kids: height in cm), matching the size guide.
const _women = {'XS': (32, 26, 35), 'S': (34, 28, 37), 'M': (36, 30, 39), 'L': (38, 32, 41), 'XL': (40, 34, 43)};
const _men = {'XS': (36, 30, 0), 'S': (38, 32, 0), 'M': (40, 34, 0), 'L': (42, 36, 0), 'XL': (44, 38, 0)};
const _kids = {'2-3Y': 98, '4-5Y': 110, '6-7Y': 122, '8-9Y': 134};

enum Fit { women, men, kids }

Fit fitFor(Product? p) => p?.category == 'Men'
    ? Fit.men
    : p?.category == 'Kids'
        ? Fit.kids
        : Fit.women;

/// The size to suggest for these measurements (in cm), and a note.
(String?, String) recommend(Fit fit, Map<String, double> m) {
  double inch(String k) => (m[k] ?? 0) / 2.54;
  if (fit == Fit.kids) {
    final h = m['height'] ?? 0;
    if (h <= 0) return (null, '');
    for (final e in _kids.entries) {
      if (h <= e.value) return (e.key, tr('For a height up to {cm} cm.', {'cm': e.value}));
    }
    return (null, tr('Taller than our kids sizes. Write to us and we will make it to measure.'));
  }
  final chart = fit == Fit.men ? _men : _women;
  final top = inch(fit == Fit.men ? 'chest' : 'bust'), waist = inch('waist'), hips = inch('hips');
  if (top <= 0 || waist <= 0) return (null, '');
  for (final e in chart.entries) {
    final (b, w, h) = e.value;
    if (top <= b + .5 && waist <= w + .5 && (fit == Fit.men || hips <= 0 || hips <= h + .5)) {
      final snug = top > b - .5 || waist > w - .5;
      return (e.key, snug ? tr('A close fit. If you like it relaxed, take one size up.') : tr('A comfortable fit with room to move.'));
    }
  }
  return (null, tr('Larger than our chart. Every piece can be made to your measurements: write to us.'));
}

/// Guided measuring that saves the numbers and suggests a size.
class MeasureScreen extends StatefulWidget {
  final Product? product;
  const MeasureScreen({super.key, this.product});
  @override
  State<MeasureScreen> createState() => _MeasureScreenState();
}

class _MeasureScreenState extends State<MeasureScreen> {
  late Fit fit = fitFor(widget.product);
  bool inches = false;
  late final Map<String, TextEditingController> _c = {
    for (final k in ['bust', 'chest', 'waist', 'hips', 'height'])
      k: TextEditingController(text: _show(k, Scope.read(context).measures[k])),
  };

  bool _in(String k) => inches && k != 'height';
  String _show(String k, double? cm) => cm == null ? '' : (_in(k) ? cm / 2.54 : cm).toStringAsFixed(_in(k) ? 1 : 0);

  Map<String, double> get _cm => {
        for (final e in _c.entries)
          if (double.tryParse(e.value.text.replaceAll(',', '.')) case final v? when v > 0) e.key: _in(e.key) ? v * 2.54 : v,
      };

  void _toggleUnits(bool toInches) {
    final cm = _cm;
    setState(() {
      inches = toInches;
      for (final e in _c.entries) {
        e.value.text = _show(e.key, cm[e.key]);
      }
    });
  }

  List<(String, String, String)> get _fields => switch (fit) {
        Fit.women => [
            ('bust', tr('Bust'), tr('Around the fullest part, tape level under the arms.')),
            ('waist', tr('Waist'), tr('Around the narrowest part, usually just above the navel.')),
            ('hips', tr('Hips'), tr('Around the fullest part of the hips. Optional.')),
          ],
        Fit.men => [
            ('chest', tr('Chest'), tr('Around the fullest part, under the arms, breathing normally.')),
            ('waist', tr('Waist'), tr('Where you wear your trousers.')),
          ],
        Fit.kids => [
            ('height', tr('Height'), tr('Standing straight, without shoes. In centimetres.')),
          ],
      };

  @override
  Widget build(BuildContext context) {
    final s = Scope.of(context);
    final cm = _cm;
    final (size, note) = recommend(fit, cm);
    final available = widget.product == null || size == null || widget.product!.sizes.contains(size);
    return Scaffold(
      appBar: AppBar(title: Text(tr('Find my size'), style: A.display(24))),
      body: ListView(padding: const EdgeInsets.fromLTRB(20, 4, 20, 130), children: [
        if (widget.product != null) Text(widget.product!.name, style: A.body(13, color: A.zari)),
        Text(tr('Measure once, shop easy'), style: A.display(34)).reveal(),
        const SizedBox(height: 6),
        Text(tr('Use a soft tape over light clothing. We keep your numbers on this phone for next time.'), style: A.body(14.5, color: A.mut)).reveal(i: 1),
        const SizedBox(height: 18),
        if (widget.product == null)
          SegmentedButton<Fit>(
            segments: [
              ButtonSegment(value: Fit.women, label: Text(tr('Her'))),
              ButtonSegment(value: Fit.men, label: Text(tr('Him'))),
              ButtonSegment(value: Fit.kids, label: Text(tr('Child'))),
            ],
            selected: {fit},
            onSelectionChanged: (v) => setState(() => fit = v.first),
          ),
        if (fit != Fit.kids) ...[
          const SizedBox(height: 12),
          Row(children: [
            Text(tr('Units'), style: A.body(13, color: A.mut)),
            const SizedBox(width: 12),
            ChoiceChip(label: const Text('cm'), selected: !inches, onSelected: (_) => _toggleUnits(false)),
            const SizedBox(width: 8),
            ChoiceChip(label: const Text('in'), selected: inches, onSelected: (_) => _toggleUnits(true)),
          ]),
        ],
        const SizedBox(height: 14),
        for (final (i, (k, label, hint)) in _fields.indexed)
          Padding(
            padding: const EdgeInsets.only(bottom: 14),
            child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Container(
                width: 30,
                height: 30,
                margin: const EdgeInsets.only(top: 14, right: 12),
                alignment: Alignment.center,
                decoration: BoxDecoration(shape: BoxShape.circle, border: Border.all(color: A.zari)),
                child: Text('${i + 1}', style: A.body(13, color: A.zari)),
              ),
              Expanded(
                child: TextField(
                  controller: _c[k],
                  keyboardType: const TextInputType.numberWithOptions(decimal: true),
                  inputFormatters: [FilteringTextInputFormatter.allow(RegExp(r'[0-9.,]'))],
                  onChanged: (_) => setState(() {}),
                  decoration: InputDecoration(labelText: label, helperText: hint, helperMaxLines: 2, suffixText: k == 'height' || !inches ? 'cm' : 'in'),
                ),
              ),
            ]),
          ).reveal(i: 2 + i),
        const SizedBox(height: 8),
        AnimatedSwitcher(
          duration: 350.ms,
          child: note.isEmpty
              ? const SizedBox()
              : Panel(
                  key: ValueKey('$size$note'),
                  child: Row(children: [
                    Container(
                      width: 64,
                      height: 64,
                      alignment: Alignment.center,
                      decoration: BoxDecoration(shape: BoxShape.circle, color: size == null ? A.deep : A.zari),
                      child: size == null ? const Icon(Icons.straighten, color: A.zari) : FittedBox(child: Padding(padding: const EdgeInsets.all(8), child: Text(size, style: A.display(24, color: A.deep)))),
                    ),
                    const SizedBox(width: 16),
                    Expanded(
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Text(size == null ? tr('Made to measure') : tr('We suggest {size}', {'size': size}), style: A.display(22)),
                        const SizedBox(height: 2),
                        Text(note, style: A.body(13, color: A.mut)),
                        if (!available) Text(tr('This piece does not come in that size.'), style: A.body(13, color: A.rani)),
                      ]),
                    ),
                  ]),
                ),
        ),
        const SizedBox(height: 20),
        Btn(
          widget.product != null && size != null && available ? tr('Choose {size}', {'size': size}) : tr('Save my measurements'),
          icon: Icons.check,
          onTap: cm.isEmpty
              ? null
              : () {
                  HapticFeedback.mediumImpact();
                  s.saveMeasures({...s.measures, ...cm});
                  if (widget.product != null && size != null && available) {
                    Navigator.of(context).pop(size);
                  } else {
                    toast(context, tr('Measurements saved'));
                  }
                },
        ),
      ]),
    );
  }
}

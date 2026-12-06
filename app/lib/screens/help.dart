import 'package:material_ui/material_ui.dart';
import '../api.dart';
import '../i18n.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets/ui.dart';

/// Help pages from the CMS: shipping, returns, size guide, privacy.
class HelpScreen extends StatefulWidget {
  final String slug, title;
  const HelpScreen({super.key, required this.slug, required this.title});
  @override
  State<HelpScreen> createState() => _HelpScreenState();
}

class _HelpScreenState extends State<HelpScreen> {
  late Future<Map<String, dynamic>> _f;
  @override
  void initState() {
    super.initState();
    _f = Scope.read(context).api.page(widget.slug);
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: Text(tr(widget.title), style: A.display(22))),
        body: FutureBuilder(
          future: _f,
          builder: (_, snap) {
            if (snap.hasError) return Empty(icon: Icons.cloud_off_outlined, title: tr('Could not open'), text: snap.error is ApiError ? '${snap.error}' : tr('Please try again.'));
            if (!snap.hasData) return const Center(child: CircularProgressIndicator());
            final paras = (snap.data!['body'] ?? '').toString().split(RegExp(r'\n\s*\n'));
            return ListView(padding: const EdgeInsets.fromLTRB(22, 18, 22, 120), children: [
              Eyebrow(tr('Help')),
              const SizedBox(height: 8),
              Text(tr(snap.data!['title'] ?? widget.title), style: A.display(40)).reveal(),
              const SizedBox(height: 14),
              const Align(alignment: Alignment.centerLeft, child: ZariRule(width: 30)),
              const SizedBox(height: 22),
              for (var i = 0; i < paras.length; i++)
                Padding(padding: const EdgeInsets.only(bottom: 16), child: Text(tr(paras[i].trim()), style: A.body(16, height: 1.7)).reveal(i: i + 1)),
            ]);
          },
        ),
      );
}

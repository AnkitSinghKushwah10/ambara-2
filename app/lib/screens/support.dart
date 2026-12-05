import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';
import '../i18n.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets/ui.dart';
import 'booking.dart';
import 'help.dart';

/// Contact the atelier, start an exchange, and quick answers.
class SupportScreen extends StatelessWidget {
  /// When opened from an order, the order number goes into the message.
  final String? orderNumber;
  const SupportScreen({super.key, this.orderNumber});

  static Future<void> open(BuildContext context, Uri uri) async {
    final ok = await launchUrl(uri, mode: LaunchMode.externalApplication).catchError((_) => false);
    if (!ok && context.mounted) toast(context, tr('Could not open this on your phone.'), error: true);
  }

  static Uri whatsapp(String phone, String text) => Uri.parse('https://wa.me/${phone.replaceAll(RegExp(r'\D'), '')}?text=${Uri.encodeComponent(text)}');
  static Uri email(String to, String subject, [String body = '']) => Uri(scheme: 'mailto', path: to, query: 'subject=${Uri.encodeComponent(subject)}&body=${Uri.encodeComponent(body)}');

  @override
  Widget build(BuildContext context) {
    final s = Scope.of(context);
    final mail = s.site?.content['contactEmail']?.toString() ?? 'care@ambara.example';
    final phone = s.site?.content['contactPhone']?.toString() ?? '';
    final about = orderNumber == null ? '' : tr('About order {n}', {'n': orderNumber!});
    final hello = [tr('Namaste Ambara,'), if (about.isNotEmpty) about].join(' ');
    void push(Widget w) => Navigator.of(context).push(MaterialPageRoute(builder: (_) => w));
    final faq = [
      (tr('When will my order arrive?'), tr('In India in 5 to 9 working days, abroad in 10 to 15. Made-to-order pieces ship when they come off the loom.')),
      (tr('Can I exchange a piece?'), tr('Yes, within 7 days of delivery, unworn and with its tags and authenticity card. Custom-fit pieces are final sale.')),
      (tr('Can I change my size after ordering?'), tr('Write to us before your piece goes on the loom and we will change it for you.')),
      (tr('How do I care for silk and zari?'), tr('Dry clean only. Store folded in the muslin bag it came in, and refold every few months.')),
    ];

    return Scaffold(
      appBar: AppBar(title: Text(tr('Help and support'), style: A.display(24))),
      body: ListView(padding: const EdgeInsets.fromLTRB(20, 8, 20, 120), children: [
        Text(tr('We are here for you'), style: A.display(36)).reveal(),
        const SizedBox(height: 8),
        Text(tr('A real person at the atelier answers, usually within a day.'), style: A.body(15, color: A.mut)).reveal(i: 1),
        const SizedBox(height: 22),
        if (phone.isNotEmpty)
          _Contact(Icons.chat_outlined, tr('WhatsApp a stylist'), phone, () => open(context, whatsapp(phone, hello)), 2),
        _Contact(Icons.videocam_outlined, tr('Video call with a stylist'), tr('Book a free call, join from your phone'), () => push(const BookingScreen(video: true)), 2),
        _Contact(Icons.storefront_outlined, tr('Visit a store'), tr('Book a time and we have your pieces ready'), () => push(const BookingScreen()), 2),
        _Contact(Icons.mail_outline, tr('Email us'), mail, () => open(context, email(mail, about.isEmpty ? tr('A question for Ambara') : about, '$hello\n\n')), 3),
        if (phone.isNotEmpty)
          _Contact(Icons.call_outlined, tr('Call the atelier'), tr('Mon to Sat, 10:00 to 19:00 IST'), () => open(context, Uri(scheme: 'tel', path: phone.replaceAll(' ', ''))), 4),
        const SizedBox(height: 26),
        Panel(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Eyebrow(tr('Returns and exchange')),
            const SizedBox(height: 8),
            Text(tr('Exchange within 7 days'), style: A.display(24)),
            const SizedBox(height: 6),
            Text(tr('Tell us your order number and what you would like instead. We arrange the pickup.'), style: A.body(14, color: A.mut)),
            const SizedBox(height: 14),
            Btn(tr('Start an exchange'), icon: Icons.swap_horiz, onTap: () {
              final subject = orderNumber == null ? tr('Exchange request') : '${tr('Exchange request')}: $orderNumber';
              open(context, email(mail, subject, '$hello\n\n${tr('I would like to exchange')}: \n${tr('Reason')}: \n'));
            }),
            const SizedBox(height: 8),
            Center(
              child: TextButton(
                onPressed: () => push(const HelpScreen(slug: 'returns', title: 'Returns and exchange')),
                child: Text(tr('Read the full policy'), style: A.body(13, color: A.zari)),
              ),
            ),
          ]),
        ).reveal(i: 5),
        const SizedBox(height: 30),
        Eyebrow(tr('Quick answers')),
        const SizedBox(height: 6),
        for (final (i, f) in faq.indexed)
          Theme(
            data: Theme.of(context).copyWith(dividerColor: Colors.transparent),
            child: ExpansionTile(
              tilePadding: EdgeInsets.zero,
              iconColor: A.zari,
              collapsedIconColor: A.mut,
              title: Text(f.$1, style: A.body(15.5)),
              childrenPadding: const EdgeInsets.only(bottom: 14),
              expandedCrossAxisAlignment: CrossAxisAlignment.start,
              children: [Text(f.$2, style: A.body(14, color: A.mut, height: 1.6))],
            ),
          ).reveal(i: 6 + i),
        const SizedBox(height: 20),
        Wrap(spacing: 8, runSpacing: 8, children: [
          for (final p in s.site?.pages ?? const <Map<String, dynamic>>[])
            ActionChip(
              label: Text(tr(p['title']), style: A.body(13)),
              backgroundColor: A.surface,
              side: const BorderSide(color: A.line),
              onPressed: () => push(HelpScreen(slug: p['slug'], title: p['title'])),
            ),
        ]),
      ]),
    );
  }
}

class _Contact extends StatelessWidget {
  final IconData icon;
  final String title, sub;
  final VoidCallback onTap;
  final int i;
  const _Contact(this.icon, this.title, this.sub, this.onTap, this.i);
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(bottom: 10),
        child: Semantics(
          button: true,
          label: '$title, $sub',
          child: Pressable(
            onTap: onTap,
            child: Panel(
              padding: const EdgeInsets.all(14),
              child: Row(children: [
                Container(
                  width: 44,
                  height: 44,
                  decoration: const BoxDecoration(shape: BoxShape.circle, color: A.deep),
                  child: Icon(icon, color: A.zari, size: 21),
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(title, style: A.body(15.5, weight: FontWeight.w500)),
                    Text(sub, style: A.body(13, color: A.mut)),
                  ]),
                ),
                const Icon(Icons.arrow_outward, color: A.mut, size: 18),
              ]),
            ),
          ),
        ),
      ).reveal(i: i);
}

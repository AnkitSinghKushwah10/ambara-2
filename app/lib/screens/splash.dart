import 'package:material_ui/material_ui.dart';
import 'package:flutter_animate/flutter_animate.dart';
import '../i18n.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets/chakra.dart';
import '../widgets/ui.dart';
import 'shell.dart';

/// Opening screen: the wordmark weaves in while the catalogue loads.
class Splash extends StatefulWidget {
  const Splash({super.key});
  @override
  State<Splash> createState() => _SplashState();
}

class _SplashState extends State<Splash> {
  @override
  void initState() {
    super.initState();
    final s = Scope.read(context);
    Future.wait([s.init(), Future.delayed(const Duration(milliseconds: 2200))]).then((_) {
      if (!mounted) return;
      Navigator.of(context).pushReplacement(PageRouteBuilder(
        transitionDuration: 900.ms,
        pageBuilder: (_, _, _) => Shell(key: shellKey),
        transitionsBuilder: (_, a, _, c) => FadeTransition(opacity: CurvedAnimation(parent: a, curve: Curves.easeOut), child: c),
      ));
    });
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        body: Container(
          width: double.infinity,
          height: double.infinity,
          decoration: const BoxDecoration(gradient: A.heroGradient),
          child: Stack(alignment: Alignment.center, children: [
            const Mandala(size: 520, opacity: .14).animate().fadeIn(duration: 1200.ms).scale(begin: const Offset(.8, .8), duration: 2.seconds, curve: A.ease),
            Column(mainAxisSize: MainAxisSize.min, children: [
              // The icon's chakra, turning, picks up where the launch screen left off.
              const TurningChakra(size: 150).animate().fadeIn(duration: 500.ms).scale(begin: const Offset(1.07, 1.07), duration: 900.ms, curve: A.ease),
              const SizedBox(height: 26),
              Text('अम्बर', style: A.deva(22)).animate().fadeIn(delay: 300.ms, duration: 800.ms).moveY(begin: 10, end: 0),
              const SizedBox(height: 10),
              Text('AMBARA', style: A.display(52, spacing: 18))
                  .animate()
                  .fadeIn(delay: 500.ms, duration: 900.ms)
                  .custom(duration: 1400.ms, curve: A.ease, builder: (_, v, c) => ShaderMask(
                        shaderCallback: (r) => LinearGradient(colors: const [A.ink, A.zariLight, A.ink], stops: [v - .3, v, v + .3]).createShader(r),
                        child: c,
                      )),
              const SizedBox(height: 18),
              const ZariRule(width: 70).animate().fadeIn(delay: 900.ms).scaleX(begin: 0, end: 1, duration: 900.ms, curve: A.ease),
              const SizedBox(height: 18),
              Text(tr('Woven slowly. Worn forever.'), style: A.body(14, color: A.mut, spacing: 1.4)).animate().fadeIn(delay: 1200.ms, duration: 800.ms),
            ]),
          ]),
        ),
      );
}

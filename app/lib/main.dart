import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'screens/splash.dart';
import 'state.dart';
import 'theme.dart';

final rootNav = GlobalKey<NavigatorState>();

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  SystemChrome.setSystemUIOverlayStyle(const SystemUiOverlayStyle(
    statusBarColor: Colors.transparent,
    statusBarIconBrightness: Brightness.light,
    statusBarBrightness: Brightness.dark,
    systemNavigationBarColor: A.night,
  ));
  runApp(AmbaraApp(state: AppState()));
}

class AmbaraApp extends StatelessWidget {
  final AppState state;
  const AmbaraApp({super.key, required this.state});
  @override
  Widget build(BuildContext context) => Scope(
        state: state,
        child: MaterialApp(
          title: 'Ambara',
          navigatorKey: rootNav,
          debugShowCheckedModeBanner: false,
          theme: A.theme(),
          home: const Splash(),
        ),
      );
}

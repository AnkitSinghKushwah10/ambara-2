import 'package:material_ui/material_ui.dart';
import 'package:cupertino_ui/cupertino_ui.dart' show CupertinoPageTransitionsBuilder;
import 'package:google_fonts/google_fonts.dart';

/// Ambara's palette: indigo night, zari gold, rani pink, warm paper.
class A {
  static const night = Color(0xFF0E0D1A);
  static const deep = Color(0xFF14122A);
  static const deep2 = Color(0xFF1D1A38);
  static const surface = Color(0xFF16142A);
  static const line = Color(0xFF2A2740);
  static const ink = Color(0xFFECE6DA);
  static const mut = Color(0xFFA39FB3);
  static const zari = Color(0xFFC8A96A);
  static const zariLight = Color(0xFFE2C98F);
  static const rani = Color(0xFFD0628F);
  static const plum = Color(0xFF2A1838);
  static const wine = Color(0xFF5E1A3F);
  static const ok = Color(0xFF6CC08A);
  static const paper = Color(0xFFF4EFE4);

  static const heroGradient = LinearGradient(
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
    colors: [deep, plum, wine],
    stops: [0, .58, 1],
  );

  static TextStyle display(double size, {Color color = ink, double height = 1.05, double spacing = .2}) =>
      GoogleFonts.italiana(fontSize: size, color: color, height: height, letterSpacing: spacing);
  static TextStyle body(double size, {Color color = ink, FontWeight weight = FontWeight.w400, double spacing = 0, double height = 1.5}) =>
      GoogleFonts.jost(fontSize: size, color: color, fontWeight: weight, letterSpacing: spacing, height: height);
  static TextStyle deva(double size, {Color color = zari}) => GoogleFonts.tiroDevanagariHindi(fontSize: size, color: color);
  static TextStyle eyebrow({Color color = zari}) => body(11.5, color: color, weight: FontWeight.w500, spacing: 2.2);

  static const ease = Cubic(.2, .7, .2, 1);

  static ThemeData theme() {
    final base = ThemeData(brightness: Brightness.dark, useMaterial3: true);
    return base.copyWith(
      scaffoldBackgroundColor: night,
      colorScheme: const ColorScheme.dark(primary: zari, secondary: rani, surface: surface, onPrimary: deep, onSurface: ink, error: rani),
      textTheme: GoogleFonts.jostTextTheme(base.textTheme).apply(bodyColor: ink, displayColor: ink),
      appBarTheme: AppBarTheme(
        backgroundColor: night,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        centerTitle: true,
        titleTextStyle: display(24, spacing: 6),
        iconTheme: const IconThemeData(color: ink),
      ),
      dividerColor: line,
      snackBarTheme: SnackBarThemeData(
        backgroundColor: deep,
        contentTextStyle: body(14),
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(side: const BorderSide(color: zari), borderRadius: BorderRadius.circular(2)),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: surface,
        labelStyle: body(14, color: mut),
        floatingLabelStyle: body(13, color: zari),
        hintStyle: body(14, color: mut),
        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
        border: OutlineInputBorder(borderRadius: BorderRadius.circular(2), borderSide: const BorderSide(color: line)),
        enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(2), borderSide: const BorderSide(color: line)),
        focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(2), borderSide: const BorderSide(color: zari)),
        errorBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(2), borderSide: const BorderSide(color: rani)),
        focusedErrorBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(2), borderSide: const BorderSide(color: rani)),
      ),
      checkboxTheme: CheckboxThemeData(
        fillColor: WidgetStateProperty.resolveWith((s) => s.contains(WidgetState.selected) ? zari : Colors.transparent),
        checkColor: const WidgetStatePropertyAll(deep),
        side: const BorderSide(color: mut),
      ),
      radioTheme: const RadioThemeData(fillColor: WidgetStatePropertyAll(zari)),
      progressIndicatorTheme: const ProgressIndicatorThemeData(color: zari),
      pageTransitionsTheme: const PageTransitionsTheme(builders: {
        TargetPlatform.android: CupertinoPageTransitionsBuilder(),
        TargetPlatform.iOS: CupertinoPageTransitionsBuilder(),
      }),
    );
  }
}

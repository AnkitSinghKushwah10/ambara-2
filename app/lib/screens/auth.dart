import 'package:material_ui/material_ui.dart';
import 'package:flutter_animate/flutter_animate.dart';
import '../api.dart';
import '../i18n.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets/ui.dart';

enum _Mode { signIn, signUp, forgot }

/// Sign in, create an account or ask for a reset link.
/// Pushed as a dialog it pops with true; embedded in the Account tab it just signs in.
class AuthScreen extends StatefulWidget {
  final String? reason;
  final bool embedded;
  const AuthScreen({super.key, this.reason, this.embedded = false});
  @override
  State<AuthScreen> createState() => _AuthScreenState();
}

class _AuthScreenState extends State<AuthScreen> {
  _Mode mode = _Mode.signIn;
  final _name = TextEditingController(), _email = TextEditingController(), _pass = TextEditingController();
  final _form = GlobalKey<FormState>();
  bool busy = false, hide = true;
  String? error, info;

  Future<void> _go() async {
    if (!_form.currentState!.validate()) return;
    final s = Scope.read(context);
    setState(() {
      busy = true;
      error = info = null;
    });
    try {
      switch (mode) {
        case _Mode.signIn:
          await s.signIn(_email.text.trim(), _pass.text);
        case _Mode.signUp:
          await s.signUp(_name.text.trim(), _email.text.trim(), _pass.text);
        case _Mode.forgot:
          info = await s.forgot(_email.text.trim());
      }
      if (mode != _Mode.forgot && mounted) {
        toast(context, 'Namaste, ${s.user!.name.split(' ').first}');
        if (!widget.embedded) Navigator.of(context).pop(true);
      }
    } on ApiError catch (e) {
      error = e.message;
    }
    if (mounted) setState(() => busy = false);
  }

  void _switch(_Mode m) => setState(() {
        mode = m;
        error = info = null;
      });

  @override
  Widget build(BuildContext context) {
    final title = switch (mode) { _Mode.signIn => tr('Welcome back'), _Mode.signUp => tr('Join Ambara'), _Mode.forgot => tr('Forgot password') };
    final sub = switch (mode) {
      _Mode.signIn => widget.reason ?? tr('Sign in to see your orders, track deliveries and check out faster.'),
      _Mode.signUp => tr('An account keeps your bag, addresses and orders in one place.'),
      _Mode.forgot => tr('Enter your email and we will send you a link to choose a new password.'),
    };
    return Scaffold(
      appBar: widget.embedded ? null : AppBar(leading: IconButton(icon: const Icon(Icons.close), onPressed: () => Navigator.of(context).pop(false))),
      body: Stack(children: [
        const Positioned(top: -120, right: -140, child: Mandala(size: 420, opacity: .12)),
        SafeArea(
          child: ListView(padding: EdgeInsets.fromLTRB(24, widget.embedded ? 40 : 8, 24, 120), children: [
            if (widget.embedded) ...[
              const Align(alignment: Alignment.centerRight, child: LanguageButton()),
              Center(child: Column(children: [Text('AMBARA', style: A.display(28, spacing: 12)), Text('अम्बर', style: A.deva(13))])),
              const SizedBox(height: 40),
            ],
            AnimatedSwitcher(
              duration: 350.ms,
              transitionBuilder: (c, a) => FadeTransition(opacity: a, child: SlideTransition(position: Tween(begin: const Offset(.05, 0), end: Offset.zero).animate(a), child: c)),
              child: Column(key: ValueKey(mode), crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(title, style: A.display(44)),
                const SizedBox(height: 10),
                Text(sub, style: A.body(15, color: A.mut)),
              ]),
            ),
            const SizedBox(height: 28),
            if (mode != _Mode.forgot)
              Container(
                height: 46,
                decoration: BoxDecoration(border: Border.all(color: A.line), borderRadius: BorderRadius.circular(23)),
                child: LayoutBuilder(builder: (_, c) {
                  final w = c.maxWidth / 2;
                  return Stack(children: [
                    AnimatedPositioned(
                      duration: 350.ms,
                      curve: A.ease,
                      left: mode == _Mode.signIn ? 3 : w + 3,
                      top: 3,
                      bottom: 3,
                      width: w - 6,
                      child: Container(decoration: BoxDecoration(color: A.zari, borderRadius: BorderRadius.circular(20))),
                    ),
                    Row(children: [
                      for (final m in [_Mode.signIn, _Mode.signUp])
                        Expanded(
                          child: GestureDetector(
                            behavior: HitTestBehavior.opaque,
                            onTap: () => _switch(m),
                            child: Center(
                              child: AnimatedDefaultTextStyle(
                                duration: 250.ms,
                                style: A.body(13.5, color: mode == m ? A.deep : A.ink, weight: FontWeight.w500, spacing: .6),
                                child: Text(m == _Mode.signIn ? tr('Sign in') : tr('Create account')),
                              ),
                            ),
                          ),
                        ),
                    ]),
                  ]);
                }),
              ),
            const SizedBox(height: 22),
            Form(
              key: _form,
              child: AnimatedSize(
                duration: 350.ms,
                curve: A.ease,
                child: Column(children: [
                  if (mode == _Mode.signUp) ...[
                    TextFormField(
                      controller: _name,
                      textCapitalization: TextCapitalization.words,
                      decoration: InputDecoration(labelText: tr('Full name'), prefixIcon: Icon(Icons.person_outline)),
                      validator: (v) => (v ?? '').trim().isEmpty ? tr('Please enter your name') : null,
                    ),
                    const SizedBox(height: 12),
                  ],
                  TextFormField(
                    controller: _email,
                    keyboardType: TextInputType.emailAddress,
                    autofillHints: const [AutofillHints.email],
                    decoration: InputDecoration(labelText: tr('Email'), prefixIcon: Icon(Icons.mail_outline)),
                    validator: (v) => RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$').hasMatch((v ?? '').trim()) ? null : tr('Enter a valid email'),
                  ),
                  if (mode != _Mode.forgot) ...[
                    const SizedBox(height: 12),
                    TextFormField(
                      controller: _pass,
                      obscureText: hide,
                      autofillHints: [mode == _Mode.signUp ? AutofillHints.newPassword : AutofillHints.password],
                      decoration: InputDecoration(
                        labelText: tr('Password'),
                        prefixIcon: const Icon(Icons.lock_outline),
                        helperText: mode == _Mode.signUp ? tr('At least 8 characters') : null,
                        helperStyle: A.body(12, color: A.mut),
                        suffixIcon: IconButton(icon: Icon(hide ? Icons.visibility_outlined : Icons.visibility_off_outlined, color: A.mut), onPressed: () => setState(() => hide = !hide)),
                      ),
                      validator: (v) => (v ?? '').length < (mode == _Mode.signUp ? 8 : 1) ? (mode == _Mode.signUp ? tr('Use at least 8 characters') : tr('Enter your password')) : null,
                      onFieldSubmitted: (_) => _go(),
                    ),
                  ],
                ]),
              ),
            ),
            if (mode == _Mode.signIn)
              Align(
                alignment: Alignment.centerRight,
                child: TextButton(onPressed: () => _switch(_Mode.forgot), child: Text(tr('Forgot password?'), style: A.body(13.5, color: A.zari))),
              ),
            const SizedBox(height: 10),
            if (error != null) Padding(padding: const EdgeInsets.only(bottom: 14), child: Text(error!, style: A.body(14, color: A.rani)).animate().shakeX(hz: 4, amount: 4)),
            if (info != null)
              Padding(
                padding: const EdgeInsets.only(bottom: 14),
                child: Panel(
                  child: Row(children: [
                    const Icon(Icons.mark_email_read_outlined, color: A.ok),
                    const SizedBox(width: 12),
                    Expanded(child: Text(info!, style: A.body(14))),
                  ]),
                ).animate().fadeIn().moveY(begin: 10, end: 0),
              ),
            Btn(switch (mode) { _Mode.signIn => tr('Sign in'), _Mode.signUp => tr('Create account'), _Mode.forgot => tr('Send reset link') }, busy: busy, onTap: _go),
            if (mode == _Mode.forgot)
              Center(child: TextButton(onPressed: () => _switch(_Mode.signIn), child: Text(tr('Back to sign in'), style: A.body(14, color: A.zari)))),
          ]),
        ),
      ]),
    );
  }
}

import 'package:material_ui/material_ui.dart';
import '../api.dart';
import '../i18n.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets/ui.dart';

class ProfileScreen extends StatefulWidget {
  const ProfileScreen({super.key});
  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> {
  late final _name = TextEditingController(text: Scope.read(context).user?.name);
  late final _phone = TextEditingController(text: Scope.read(context).user?.phone);
  final _cur = TextEditingController(), _next = TextEditingController();
  bool savingP = false, savingPw = false;

  Future<void> _saveProfile() async {
    setState(() => savingP = true);
    try {
      await Scope.read(context).updateProfile(_name.text.trim(), _phone.text.trim());
      if (mounted) toast(context, tr('Profile saved'));
    } on ApiError catch (e) {
      if (mounted) toast(context, e.message, error: true);
    }
    if (mounted) setState(() => savingP = false);
  }

  Future<void> _savePassword() async {
    setState(() => savingPw = true);
    try {
      await Scope.read(context).api.call('/me/password', method: 'POST', body: {'current': _cur.text, 'next': _next.text});
      _cur.clear();
      _next.clear();
      if (mounted) toast(context, tr('Password changed'));
    } on ApiError catch (e) {
      if (mounted) toast(context, e.message, error: true);
    }
    if (mounted) setState(() => savingPw = false);
  }

  @override
  Widget build(BuildContext context) {
    final u = Scope.of(context).user;
    return Scaffold(
      appBar: AppBar(title: Text(tr('Profile'), style: A.display(24))),
      body: ListView(padding: const EdgeInsets.fromLTRB(20, 12, 20, 120), children: [
        Eyebrow(tr('Your details')),
        const SizedBox(height: 14),
        TextField(controller: _name, textCapitalization: TextCapitalization.words, decoration: InputDecoration(labelText: tr('Full name'))).reveal(),
        const SizedBox(height: 12),
        TextField(controller: _phone, keyboardType: TextInputType.phone, decoration: InputDecoration(labelText: tr('Phone'))).reveal(i: 1),
        const SizedBox(height: 12),
        TextField(enabled: false, controller: TextEditingController(text: u?.email), decoration: InputDecoration(labelText: tr('Email'))).reveal(i: 2),
        const SizedBox(height: 16),
        Btn(tr('Save details'), busy: savingP, onTap: _saveProfile),
        const SizedBox(height: 40),
        Eyebrow(tr('Change password')),
        const SizedBox(height: 14),
        TextField(controller: _cur, obscureText: true, decoration: InputDecoration(labelText: tr('Current password'))),
        const SizedBox(height: 12),
        TextField(controller: _next, obscureText: true, decoration: InputDecoration(labelText: tr('New password'), helperText: tr('At least 8 characters'))),
        const SizedBox(height: 16),
        Btn(tr('Change password'), style: BtnStyle.line, busy: savingPw, onTap: _savePassword),
      ]),
    );
  }
}

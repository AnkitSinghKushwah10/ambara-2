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

  Future<void> _delete() async {
    final pw = TextEditingController();
    String? err;
    bool busy = false;
    final done = await showDialog<bool>(
      context: context,
      builder: (c) => StatefulBuilder(
        builder: (c, set) => AlertDialog(
          backgroundColor: A.deep,
          title: Text(tr('Delete your account?'), style: A.display(26)),
          content: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(tr('This cannot be undone. Enter your password to confirm.'), style: A.body(14, color: A.mut)),
            const SizedBox(height: 14),
            TextField(controller: pw, obscureText: true, autofocus: true, decoration: InputDecoration(labelText: tr('Password'), errorText: err)),
          ]),
          actions: [
            TextButton(onPressed: busy ? null : () => Navigator.pop(c, false), child: Text(tr('Keep my account'), style: A.body(14, color: A.ink))),
            TextButton(
              onPressed: busy
                  ? null
                  : () async {
                      set(() => busy = true);
                      try {
                        await Scope.read(context).deleteAccount(pw.text);
                        if (c.mounted) Navigator.pop(c, true);
                      } on ApiError catch (e) {
                        set(() {
                          err = e.message;
                          busy = false;
                        });
                      }
                    },
              child: Text(tr('Delete for good'), style: A.body(14, color: A.rani, weight: FontWeight.w600)),
            ),
          ],
        ),
      ),
    );
    if (done == true && mounted) {
      toast(context, tr('Your account has been deleted.'));
      Navigator.of(context).pop();
    }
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
        const SizedBox(height: 48),
        Eyebrow(tr('Delete account')),
        const SizedBox(height: 10),
        Text(tr('This removes your name, email, phone, addresses and saved bag for good. Past orders stay with us for tax records, without your personal details.'), style: A.body(14, color: A.mut, height: 1.55)),
        const SizedBox(height: 14),
        Btn(tr('Delete my account'), style: BtnStyle.dark, icon: Icons.delete_outline, onTap: _delete),
      ]),
    );
  }
}

import 'package:material_ui/material_ui.dart';
import '../api.dart';
import '../i18n.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets/address_form.dart';
import '../widgets/ui.dart';

class AddressesScreen extends StatefulWidget {
  const AddressesScreen({super.key});
  @override
  State<AddressesScreen> createState() => _AddressesScreenState();
}

class _AddressesScreenState extends State<AddressesScreen> {
  List<Address>? list;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final r = await Scope.read(context).api.call('/addresses');
      setState(() => list = [for (final a in r) Address.fromJson(a)]);
    } on ApiError catch (e) {
      if (mounted) toast(context, e.message, error: true);
      setState(() => list = []);
    }
  }

  Future<void> _edit([Address? a]) async {
    final saved = await Navigator.of(context).push<bool>(MaterialPageRoute(builder: (_) => _EditAddress(a: a)));
    if (saved == true) _load();
  }

  Future<void> _delete(Address a) async {
    try {
      await Scope.read(context).api.call('/addresses/${a.id}', method: 'DELETE');
      _load();
    } on ApiError catch (e) {
      if (mounted) toast(context, e.message, error: true);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: Text(tr('Addresses'), style: A.display(24))),
        floatingActionButton: Padding(
          padding: const EdgeInsets.only(bottom: 80),
          child: FloatingActionButton.extended(
            backgroundColor: A.zari,
            foregroundColor: A.deep,
            onPressed: () => _edit(),
            icon: const Icon(Icons.add),
            label: Text(tr('ADD ADDRESS'), style: A.body(13, color: A.deep, weight: FontWeight.w500, spacing: 1.4)),
          ),
        ),
        body: list == null
            ? const Center(child: CircularProgressIndicator())
            : list!.isEmpty
                ? Empty(icon: Icons.location_on_outlined, title: tr('No saved addresses'), text: tr('Save one now, or tick "save this address" at checkout.'))
                : ListView(padding: const EdgeInsets.fromLTRB(20, 8, 20, 180), children: [
                    for (final (i, a) in list!.indexed)
                      Padding(
                        padding: const EdgeInsets.only(bottom: 12),
                        child: Panel(
                          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                            Row(children: [
                              Expanded(child: Text(a.label.isNotEmpty ? a.label : a.name, style: A.display(22))),
                              if (a.isDefault)
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                                  decoration: BoxDecoration(border: Border.all(color: A.zari), borderRadius: BorderRadius.circular(10)),
                                  child: Text(tr('Default'), style: A.body(11.5, color: A.zari)),
                                ),
                            ]),
                            const SizedBox(height: 6),
                            Text('${a.name}\n${a.oneLine}\n${a.phone}', style: A.body(14, color: A.mut, height: 1.5)),
                            const SizedBox(height: 6),
                            Row(children: [
                              TextButton.icon(onPressed: () => _edit(a), icon: const Icon(Icons.edit_outlined, size: 18, color: A.zari), label: Text(tr('Edit'), style: A.body(13.5, color: A.zari))),
                              TextButton.icon(onPressed: () => _delete(a), icon: const Icon(Icons.delete_outline, size: 18, color: A.rani), label: Text(tr('Delete'), style: A.body(13.5, color: A.rani))),
                            ]),
                          ]),
                        ).reveal(i: i),
                      ),
                  ]),
      );
}

class _EditAddress extends StatefulWidget {
  final Address? a;
  const _EditAddress({this.a});
  @override
  State<_EditAddress> createState() => _EditAddressState();
}

class _EditAddressState extends State<_EditAddress> {
  final _f = GlobalKey<AddressFormState>();
  late final Address a = widget.a ?? Address();
  late bool def = a.isDefault;
  bool busy = false;

  Future<void> _save() async {
    final v = _f.currentState!.read();
    if (v == null) return;
    v.isDefault = def;
    setState(() => busy = true);
    try {
      final api = Scope.read(context).api;
      if (v.id == null) {
        await api.call('/addresses', method: 'POST', body: v.toJson());
      } else {
        await api.call('/addresses/${v.id}', method: 'PATCH', body: v.toJson());
      }
      if (mounted) Navigator.of(context).pop(true);
    } on ApiError catch (e) {
      if (mounted) toast(context, e.message, error: true);
    }
    if (mounted) setState(() => busy = false);
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: Text(widget.a == null ? tr('New address') : tr('Edit address'), style: A.display(24))),
        body: ListView(padding: const EdgeInsets.fromLTRB(20, 12, 20, 120), children: [
          AddressForm(key: _f, value: a, showLabel: true),
          SwitchListTile(
            contentPadding: EdgeInsets.zero,
            value: def,
            activeThumbColor: A.zari,
            onChanged: (v) => setState(() => def = v),
            title: Text(tr('Use as my default address'), style: A.body(15)),
          ),
          const SizedBox(height: 16),
          Btn(tr('Save address'), busy: busy, onTap: _save),
        ]),
      );
}

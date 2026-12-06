import 'package:material_ui/material_ui.dart';
import '../api.dart';
import '../i18n.dart';
import '../theme.dart';

const countries = ['India', 'United States', 'United Kingdom', 'United Arab Emirates', 'Canada', 'Australia', 'Singapore', 'Germany', 'France', 'Netherlands', 'New Zealand', 'Saudi Arabia', 'Qatar', 'Malaysia', 'Nepal', 'Sri Lanka'];

/// Name, phone, street, city, state, PIN and country, checked the way the API checks them.
class AddressForm extends StatefulWidget {
  final Address value;
  final bool showLabel;
  const AddressForm({super.key, required this.value, this.showLabel = false});
  @override
  State<AddressForm> createState() => AddressFormState();
}

class AddressFormState extends State<AddressForm> {
  final _form = GlobalKey<FormState>();
  late final Map<String, TextEditingController> c;

  @override
  void initState() {
    super.initState();
    final a = widget.value;
    c = {
      'label': TextEditingController(text: a.label),
      'name': TextEditingController(text: a.name),
      'phone': TextEditingController(text: a.phone),
      'line1': TextEditingController(text: a.line1),
      'line2': TextEditingController(text: a.line2),
      'city': TextEditingController(text: a.city),
      'state': TextEditingController(text: a.state),
      'pin': TextEditingController(text: a.pin),
    };
  }

  @override
  void dispose() {
    for (final x in c.values) {
      x.dispose();
    }
    super.dispose();
  }

  /// Validates and returns the address, or null if something needs fixing.
  Address? read() {
    if (!_form.currentState!.validate()) return null;
    final a = widget.value;
    a.label = c['label']!.text.trim();
    a.name = c['name']!.text.trim();
    a.phone = c['phone']!.text.trim();
    a.line1 = c['line1']!.text.trim();
    a.line2 = c['line2']!.text.trim();
    a.city = c['city']!.text.trim();
    a.state = c['state']!.text.trim();
    a.pin = c['pin']!.text.trim();
    return a;
  }

  Widget _f(String k, String label, {TextInputType? type, String? Function(String)? check, bool optional = false}) => Padding(
        padding: const EdgeInsets.only(bottom: 12),
        child: TextFormField(
          controller: c[k],
          keyboardType: type,
          textCapitalization: type == null ? TextCapitalization.words : TextCapitalization.none,
          decoration: InputDecoration(labelText: optional ? tr('{label} (optional)', {'label': label}) : label),
          validator: (v) {
            v = (v ?? '').trim();
            if (!optional && v.isEmpty) return tr('Please fill this in');
            return check?.call(v);
          },
        ),
      );

  @override
  Widget build(BuildContext context) {
    final india = widget.value.country.toLowerCase() == 'india';
    return Form(
      key: _form,
      child: Column(children: [
        if (widget.showLabel) _f('label', tr('Label, like Home or Office'), optional: true),
        _f('name', tr('Full name')),
        _f('phone', tr('Phone'), type: TextInputType.phone, check: (v) => RegExp(r'^[+\d][\d\s-]{7,16}$').hasMatch(v) ? null : tr('Enter a valid phone number')),
        _f('line1', tr('House, street')),
        _f('line2', tr('Area, landmark'), optional: true),
        Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Expanded(child: _f('city', tr('City'))),
          const SizedBox(width: 12),
          Expanded(child: _f('state', tr('State'), optional: !india)),
        ]),
        Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Expanded(
            child: _f('pin', india ? tr('PIN code') : tr('Postal code'),
                type: india ? TextInputType.number : TextInputType.text,
                check: (v) => india
                    ? (RegExp(r'^\d{6}$').hasMatch(v) ? null : tr('6 digits'))
                    : (RegExp(r'^[A-Za-z0-9 -]{3,10}$').hasMatch(v) ? null : tr('Enter a valid code'))),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: DropdownButtonFormField<String>(
                initialValue: countries.contains(widget.value.country) ? widget.value.country : 'India',
                isExpanded: true,
                dropdownColor: A.deep,
                decoration: InputDecoration(labelText: tr('Country')),
                items: [for (final x in countries) DropdownMenuItem(value: x, child: Text(x, style: A.body(14), overflow: TextOverflow.ellipsis))],
                onChanged: (v) => setState(() => widget.value.country = v ?? 'India'),
              ),
            ),
          ),
        ]),
      ]),
    );
  }
}

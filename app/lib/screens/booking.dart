import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:intl/intl.dart';
import '../api.dart';
import '../i18n.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets/ui.dart';
import 'auth.dart';
import 'support.dart';

const _topics = ['Bridal look', 'Groom and sherwani', 'Family and jodi looks', 'Fitting and alterations', 'Just browsing'];

/// Local time of a slot. Store visits show the store's own clock; video calls show yours.
String apptWhen(Map a, {bool long = true}) {
  final wall = a['storeTime'] as String?;
  final t = wall != null ? DateTime.parse(wall) : DateTime.parse(a['startsAt']).toLocal();
  final d = long ? DateFormat.MMMMEEEEd(lang).format(t) : DateFormat.MMMEd(lang).format(t);
  final String? city = wall == null ? null : (a['store'] as Map?)?['city'];
  return '$d · ${DateFormat.Hm(lang).format(t)}${city == null ? '' : ' (${tr('{city} time', {'city': city})})'}';
}

/// Book a visit to a store, or a video call with a stylist.
class BookingScreen extends StatefulWidget {
  final bool video;
  final Product? product;
  const BookingScreen({super.key, this.video = false, this.product});
  @override
  State<BookingScreen> createState() => _BookingScreenState();
}

class _BookingScreenState extends State<BookingScreen> {
  late final AppState _s = Scope.read(context);
  late bool _video = widget.video;
  Map<String, dynamic>? _opts;
  String? _store;
  late DateTime _day = _today.add(const Duration(days: 1));
  List<Map<String, dynamic>>? _slots;
  String? _time;
  String _topic = _topics.first;
  int _guests = 1;
  final _note = TextEditingController();
  late final Set<String> _pieces = {if (widget.product != null) widget.product!.id};
  String? _error;
  bool _busy = false;

  static DateTime get _today {
    final n = DateTime.now();
    return DateTime(n.year, n.month, n.day);
  }

  @override
  void initState() {
    super.initState();
    _loadOptions();
  }

  @override
  void dispose() {
    _note.dispose();
    super.dispose();
  }

  Future<void> _loadOptions() async {
    try {
      final o = Map<String, dynamic>.from(await _s.api.call('/appointments/options'));
      setState(() {
        _opts = o;
        _store = (o['stores'] as List).isEmpty ? null : o['stores'][0]['id'];
      });
      _loadSlots();
    } on ApiError catch (e) {
      setState(() => _error = e.message);
    }
  }

  String get _dayKey => DateFormat('yyyy-MM-dd').format(_day);

  Future<void> _loadSlots() async {
    setState(() {
      _slots = null;
      _time = null;
    });
    try {
      final q = _video ? 'kind=video' : 'kind=store&store=${Uri.encodeComponent(_store ?? '')}';
      final r = await _s.api.call('/appointments/slots?$q&day=$_dayKey');
      if (mounted) setState(() => _slots = [for (final x in r) Map<String, dynamic>.from(x)]);
    } on ApiError catch (e) {
      if (mounted) setState(() => _slots = []);
      if (mounted) toast(context, e.message, error: true);
    }
  }

  Map<String, dynamic>? get _storeInfo => (_opts?['stores'] as List?)?.cast<Map>().map((m) => Map<String, dynamic>.from(m)).where((m) => m['id'] == _store).firstOrNull;

  Future<void> _book() async {
    if (!_s.signedIn) {
      final ok = await Navigator.of(context).push<bool>(MaterialPageRoute(fullscreenDialog: true, builder: (_) => AuthScreen(reason: tr('Sign in to book. We send the details to your account.'))));
      if (ok != true || !mounted) return;
    }
    setState(() => _busy = true);
    try {
      final a = await _s.book({
        'kind': _video ? 'video' : 'store',
        'store': _store,
        'day': _dayKey,
        'time': _time,
        'topic': _topic,
        'guests': _guests,
        'note': _note.text.trim(),
        'products': [for (final id in _pieces) _s.product(id)?.name ?? id],
      });
      HapticFeedback.mediumImpact();
      if (!mounted) return;
      await showModalBottomSheet(context: context, backgroundColor: A.deep, isScrollControlled: true, builder: (_) => _Booked(a));
      if (mounted) Navigator.of(context).pushReplacement(MaterialPageRoute(builder: (_) => const AppointmentsScreen()));
    } on ApiError catch (e) {
      if (mounted) toast(context, e.message, error: true);
      if (e.status == 409) _loadSlots();
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = Scope.of(context);
    final o = _opts;
    return Scaffold(
      appBar: AppBar(title: Text(tr('Book an appointment'), style: A.display(24))),
      body: o == null
          ? Center(child: _error == null ? const CircularProgressIndicator() : Padding(padding: const EdgeInsets.all(24), child: Text(_error!, style: A.body(15, color: A.rani), textAlign: TextAlign.center)))
          : ListView(padding: const EdgeInsets.fromLTRB(20, 4, 20, 140), children: [
              Text(tr('Meet a stylist'), style: A.display(34)).reveal(),
              const SizedBox(height: 6),
              Text(tr('Come to one of our stores, or see the pieces on a video call from home. Free, and no obligation to buy.'), style: A.body(14.5, color: A.mut)).reveal(i: 1),
              const SizedBox(height: 18),
              Row(children: [
                Expanded(child: _Mode(Icons.storefront_outlined, tr('Visit a store'), !_video, () => _switch(false))),
                const SizedBox(width: 10),
                Expanded(child: _Mode(Icons.videocam_outlined, tr('Video call'), _video, () => _switch(true))),
              ]).reveal(i: 2),
              const SizedBox(height: 24),
              if (!_video) ...[
                Eyebrow(tr('Store')),
                const SizedBox(height: 10),
                for (final st in (o['stores'] as List).cast<Map>())
                  _StoreTile(Map<String, dynamic>.from(st), st['id'] == _store, () {
                    setState(() => _store = st['id']);
                    _loadSlots();
                  }),
                const SizedBox(height: 14),
              ] else
                Panel(
                  child: Row(children: [
                    const Icon(Icons.info_outline, color: A.zari, size: 20),
                    const SizedBox(width: 12),
                    Expanded(child: Text(tr('A {m}-minute call with a stylist from the atelier. You join from your phone with one tap, no account or app needed.', {'m': o['video']['minutes']}), style: A.body(13.5, color: A.mut))),
                  ]),
                ),
              if (_video) const SizedBox(height: 22),
              Eyebrow(tr('Day')),
              const SizedBox(height: 10),
              SizedBox(
                height: 74,
                child: ListView.separated(
                  scrollDirection: Axis.horizontal,
                  itemCount: 21,
                  separatorBuilder: (_, _) => const SizedBox(width: 8),
                  itemBuilder: (_, i) {
                    final d = _today.add(Duration(days: i));
                    final on = d == _day;
                    return Semantics(
                      button: true,
                      selected: on,
                      label: DateFormat.MMMMEEEEd(lang).format(d),
                      child: Pressable(
                        onTap: () {
                          HapticFeedback.selectionClick();
                          setState(() => _day = d);
                          _loadSlots();
                        },
                        child: AnimatedContainer(
                          duration: const Duration(milliseconds: 200),
                          width: 56,
                          decoration: BoxDecoration(
                            color: on ? A.zari : A.surface,
                            borderRadius: BorderRadius.circular(6),
                            border: Border.all(color: on ? A.zari : A.line),
                          ),
                          child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
                            Text(DateFormat.E(lang).format(d), style: A.body(11.5, color: on ? A.deep : A.mut)),
                            Text('${d.day}', style: A.display(24, color: on ? A.deep : A.ink)),
                            Text(DateFormat.MMM(lang).format(d), style: A.body(10.5, color: on ? A.deep : A.mut)),
                          ]),
                        ),
                      ),
                    );
                  },
                ),
              ),
              const SizedBox(height: 20),
              Row(children: [
                Eyebrow(tr('Time')),
                const Spacer(),
                Text(_video ? tr('Shown in your time') : tr('{city} time', {'city': _storeInfo?['city'] ?? ''}), style: A.body(11.5, color: A.mut)),
              ]),
              const SizedBox(height: 10),
              if (_slots == null)
                const Padding(padding: EdgeInsets.all(20), child: Center(child: CircularProgressIndicator()))
              else if (!_slots!.any((x) => x['free'] == true))
                Padding(padding: const EdgeInsets.symmetric(vertical: 12), child: Text(tr('No free times on this day. Try another day.'), style: A.body(14, color: A.mut)))
              else
                Wrap(spacing: 8, runSpacing: 8, children: [
                  for (final x in _slots!)
                    if (x['free'] == true)
                      ChoiceChip(
                        label: Text(_video ? DateFormat.Hm(lang).format(DateTime.parse(x['startsAt']).toLocal()) : x['time']),
                        selected: _time == x['time'],
                        selectedColor: A.zari,
                        backgroundColor: A.surface,
                        side: BorderSide(color: _time == x['time'] ? A.zari : A.line),
                        labelStyle: A.body(14, color: _time == x['time'] ? A.deep : A.ink),
                        showCheckmark: false,
                        onSelected: (_) {
                          HapticFeedback.selectionClick();
                          setState(() => _time = x['time']);
                        },
                      ),
                ]),
              const SizedBox(height: 24),
              Eyebrow(tr('What it is about')),
              const SizedBox(height: 10),
              Wrap(spacing: 8, runSpacing: 8, children: [
                for (final t in _topics)
                  ChoiceChip(
                    label: Text(tr(t)),
                    selected: _topic == t,
                    selectedColor: A.zari.withValues(alpha: .2),
                    backgroundColor: A.surface,
                    side: BorderSide(color: _topic == t ? A.zari : A.line),
                    labelStyle: A.body(13.5, color: _topic == t ? A.zariLight : A.ink),
                    onSelected: (_) => setState(() => _topic = t),
                  ),
              ]),
              if (!_video) ...[
                const SizedBox(height: 20),
                Row(children: [
                  Expanded(child: Text(tr('How many of you are coming?'), style: A.body(15))),
                  IconButton(tooltip: tr('Fewer'), onPressed: _guests > 1 ? () => setState(() => _guests--) : null, icon: const Icon(Icons.remove_circle_outline, color: A.zari)),
                  Text('$_guests', style: A.display(24)),
                  IconButton(tooltip: tr('More'), onPressed: _guests < 6 ? () => setState(() => _guests++) : null, icon: const Icon(Icons.add_circle_outline, color: A.zari)),
                ]),
              ],
              if (s.wish.isNotEmpty || widget.product != null) ...[
                const SizedBox(height: 16),
                Eyebrow(tr('Pieces you want to see')),
                const SizedBox(height: 10),
                SizedBox(
                  height: 120,
                  child: ListView(scrollDirection: Axis.horizontal, children: [
                    for (final p in {if (widget.product != null) widget.product!, ...s.wishProducts})
                      Padding(
                        padding: const EdgeInsets.only(right: 10),
                        child: GestureDetector(
                          onTap: () => setState(() => _pieces.contains(p.id) ? _pieces.remove(p.id) : _pieces.add(p.id)),
                          child: Semantics(
                            label: p.name,
                            selected: _pieces.contains(p.id),
                            button: true,
                            child: SizedBox(
                              width: 90,
                              child: Stack(fit: StackFit.expand, children: [
                                ClipRRect(borderRadius: BorderRadius.circular(3), child: Photo(p.image, w: 256)),
                                AnimatedContainer(
                                  duration: const Duration(milliseconds: 200),
                                  decoration: BoxDecoration(
                                    borderRadius: BorderRadius.circular(3),
                                    border: Border.all(color: _pieces.contains(p.id) ? A.zari : Colors.transparent, width: 2.5),
                                  ),
                                ),
                                if (_pieces.contains(p.id)) const Positioned(top: 5, right: 5, child: Icon(Icons.check_circle, color: A.zari, size: 20)),
                              ]),
                            ),
                          ),
                        ),
                      ),
                  ]),
                ),
              ],
              const SizedBox(height: 18),
              TextField(
                controller: _note,
                maxLines: 3,
                maxLength: 600,
                decoration: InputDecoration(labelText: tr('Anything we should know? (optional)'), hintText: tr('Wedding date, colours you love, sizes…')),
              ),
              const SizedBox(height: 10),
              Btn(
                _time == null ? tr('Choose a time') : tr('Book {when}', {'when': '${DateFormat.MMMd(lang).format(_day)}, ${_video ? DateFormat.Hm(lang).format(DateTime.parse(_slots!.firstWhere((x) => x['time'] == _time)['startsAt']).toLocal()) : _time}'}),
                busy: _busy,
                icon: Icons.event_available,
                onTap: _time == null ? null : _book,
              ),
            ]),
    );
  }

  void _switch(bool video) {
    if (video == _video) return;
    HapticFeedback.selectionClick();
    setState(() => _video = video);
    _loadSlots();
  }
}

class _Mode extends StatelessWidget {
  final IconData icon;
  final String label;
  final bool on;
  final VoidCallback onTap;
  const _Mode(this.icon, this.label, this.on, this.onTap);
  @override
  Widget build(BuildContext context) => Semantics(
        button: true,
        selected: on,
        label: label,
        excludeSemantics: true,
        child: Pressable(
          onTap: onTap,
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 220),
            height: 84,
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(6),
              border: Border.all(color: on ? A.zari : A.line, width: on ? 1.5 : 1),
              color: on ? A.zari.withValues(alpha: .1) : A.surface,
            ),
            child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
              Icon(icon, color: on ? A.zari : A.mut),
              const SizedBox(height: 6),
              Text(label, style: A.body(14, color: on ? A.zariLight : A.ink, weight: FontWeight.w500)),
            ]),
          ),
        ),
      );
}

class _StoreTile extends StatelessWidget {
  final Map<String, dynamic> store;
  final bool on;
  final VoidCallback onTap;
  const _StoreTile(this.store, this.on, this.onTap);
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(bottom: 8),
        child: Semantics(
          button: true,
          selected: on,
          label: '${store['name']}, ${store['address']}',
          excludeSemantics: true,
          child: Pressable(
            onTap: onTap,
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 200),
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(6),
                color: A.surface,
                border: Border.all(color: on ? A.zari : A.line, width: on ? 1.5 : 1),
              ),
              child: Row(children: [
                Icon(on ? Icons.radio_button_checked : Icons.radio_button_off, color: on ? A.zari : A.mut, size: 20),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(store['name'], style: A.body(15.5, weight: FontWeight.w500)),
                    Text('${store['address']}', style: A.body(12.5, color: A.mut)),
                    Text(tr('Open {from}:00 to {to}:00', {'from': store['open'], 'to': store['close']}), style: A.body(12, color: A.mut)),
                  ]),
                ),
              ]),
            ),
          ),
        ),
      );
}

class _Booked extends StatelessWidget {
  final Map<String, dynamic> a;
  const _Booked(this.a);
  @override
  Widget build(BuildContext context) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(24, 28, 24, 20),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            Container(
              width: 64,
              height: 64,
              decoration: BoxDecoration(shape: BoxShape.circle, border: Border.all(color: A.zari, width: 1.5)),
              child: const Icon(Icons.check, color: A.zari, size: 32),
            ).animate().scale(begin: const Offset(.5, .5), duration: 500.ms, curve: Curves.easeOutBack),
            const SizedBox(height: 16),
            Text(tr('You are booked'), style: A.display(32)),
            const SizedBox(height: 6),
            Text(apptWhen(a), style: A.body(16, color: A.zari), textAlign: TextAlign.center),
            const SizedBox(height: 6),
            Text(
              a['kind'] == 'video'
                  ? tr('Open the app a few minutes before. The Join button appears on your booking.')
                  : tr('We will have your pieces ready at {store}.', {'store': a['store']?['name'] ?? ''}),
              style: A.body(14, color: A.mut),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 22),
            Btn(tr('See my appointments'), onTap: () => Navigator.pop(context)),
          ]),
        ),
      );
}

/// My bookings: join a call, get directions, or cancel.
class AppointmentsScreen extends StatefulWidget {
  const AppointmentsScreen({super.key});
  @override
  State<AppointmentsScreen> createState() => _AppointmentsScreenState();
}

class _AppointmentsScreenState extends State<AppointmentsScreen> {
  @override
  void initState() {
    super.initState();
    Scope.read(context).refreshOrders();
  }

  @override
  Widget build(BuildContext context) {
    final s = Scope.of(context);
    final up = s.upcoming;
    final past = s.appointments.where((a) => !up.contains(a)).toList();
    return Scaffold(
      appBar: AppBar(title: Text(tr('My appointments'), style: A.display(24))),
      // Lifted clear of the floating tab bar.
      floatingActionButton: Padding(
        padding: const EdgeInsets.only(bottom: 92),
        child: FloatingActionButton.extended(
          backgroundColor: A.zari,
          foregroundColor: A.deep,
          onPressed: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const BookingScreen())),
          icon: const Icon(Icons.add),
          label: Text(tr('Book')),
        ),
      ),
      body: s.appointments.isEmpty
          ? Empty(icon: Icons.event_outlined, title: tr('Nothing booked yet'), text: tr('Visit a store or see the pieces on a video call with a stylist.'))
          : RefreshIndicator(
              onRefresh: s.refreshOrders,
              color: A.zari,
              child: ListView(padding: const EdgeInsets.fromLTRB(20, 8, 20, 140), children: [
                if (up.isNotEmpty) ...[Eyebrow(tr('Coming up')), const SizedBox(height: 10)],
                for (final (i, a) in up.indexed) AppointmentCard(a).reveal(i: i),
                if (past.isNotEmpty) ...[const SizedBox(height: 20), Eyebrow(tr('Earlier'), color: A.mut), const SizedBox(height: 10)],
                for (final a in past) AppointmentCard(a),
              ]),
            ),
    );
  }
}

const apptStatusLabel = {'booked': 'Booked', 'confirmed': 'Confirmed', 'done': 'Done', 'no_show': 'Missed', 'cancelled': 'Cancelled'};

class AppointmentCard extends StatelessWidget {
  final Map<String, dynamic> a;
  const AppointmentCard(this.a, {super.key});

  static bool joinable(Map a) {
    if (a['videoUrl'] == null) return false;
    final start = DateTime.parse(a['startsAt']);
    final now = DateTime.now();
    return now.isAfter(start.subtract(const Duration(minutes: 15))) && now.isBefore(start.add(Duration(minutes: (a['minutes'] as int? ?? 30) + 30)));
  }

  static Future<void> join(BuildContext context, Map a) {
    final name = Scope.read(context).user?.name ?? '';
    // Jitsi reads the display name and settings from the part after #.
    final url = '${a['videoUrl']}#userInfo.displayName=${Uri.encodeComponent('"$name"')}&config.prejoinConfig.enabled=true';
    return SupportScreen.open(context, Uri.parse(url));
  }

  @override
  Widget build(BuildContext context) {
    final s = Scope.read(context);
    final video = a['kind'] == 'video';
    final status = '${a['status']}';
    final live = ['booked', 'confirmed'].contains(status);
    final c = switch (status) { 'confirmed' => A.ok, 'cancelled' || 'no_show' => A.rani, 'done' => A.mut, _ => A.zari };
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Panel(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            Icon(video ? Icons.videocam_outlined : Icons.storefront_outlined, color: A.zari, size: 20),
            const SizedBox(width: 8),
            Expanded(child: Text(video ? tr('Video call with a stylist') : (a['store']?['name'] ?? tr('Store visit')), style: A.body(15.5, weight: FontWeight.w500))),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
              decoration: BoxDecoration(color: c.withValues(alpha: .12), border: Border.all(color: c.withValues(alpha: .5)), borderRadius: BorderRadius.circular(20)),
              child: Text(tr(apptStatusLabel[status] ?? status), style: A.body(12, color: c, weight: FontWeight.w500)),
            ),
          ]),
          const SizedBox(height: 8),
          Text(apptWhen(a), style: A.display(21)),
          if (!video && a['store']?['address'] != null) Text('${a['store']['address']}', style: A.body(13, color: A.mut)),
          if (a['topic'] != null) Text('${tr('${a['topic']}')}${(a['guests'] ?? 1) > 1 ? ' · ${tr('{n} people', {'n': a['guests']})}' : ''}', style: A.body(13, color: A.mut)),
          if (a['staffNote'] != null) ...[
            const SizedBox(height: 10),
            Container(
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(color: A.deep, borderRadius: BorderRadius.circular(4), border: Border(left: BorderSide(color: A.zari.withValues(alpha: .7), width: 3))),
              child: Text(tr('From Ambara: {note}', {'note': a['staffNote']}), style: A.body(13.5)),
            ),
          ],
          if (live) ...[
            const SizedBox(height: 12),
            Row(children: [
              if (video)
                Expanded(
                  child: Btn(
                    joinable(a) ? tr('Join the call') : tr('Join opens 15 min before'),
                    icon: Icons.videocam,
                    onTap: joinable(a) ? () => join(context, a) : null,
                  ),
                )
              else
                Expanded(
                  child: Btn(tr('Directions'), style: BtnStyle.line, icon: Icons.near_me_outlined, onTap: () {
                    final q = Uri.encodeComponent('${a['store']['name']}, ${a['store']['address']}');
                    SupportScreen.open(context, Uri.parse('https://maps.apple.com/?q=$q'));
                  }),
                ),
              const SizedBox(width: 10),
              SizedBox(
                width: 120,
                child: Btn(tr('Cancel'), style: BtnStyle.line, onTap: () async {
                  final ok = await showDialog<bool>(
                    context: context,
                    builder: (c) => AlertDialog(
                      backgroundColor: A.deep,
                      title: Text(tr('Cancel this appointment?'), style: A.display(24)),
                      content: Text(apptWhen(a), style: A.body(14, color: A.mut)),
                      actions: [
                        TextButton(onPressed: () => Navigator.pop(c, false), child: Text(tr('Keep it'))),
                        TextButton(onPressed: () => Navigator.pop(c, true), child: Text(tr('Cancel it'), style: const TextStyle(color: A.rani))),
                      ],
                    ),
                  );
                  if (ok != true) return;
                  try {
                    await s.cancelAppointment(a['id']);
                    if (context.mounted) toast(context, tr('Appointment cancelled'));
                  } on ApiError catch (e) {
                    if (context.mounted) toast(context, e.message, error: true);
                  }
                }),
              ),
            ]),
          ],
        ]),
      ),
    );
  }
}

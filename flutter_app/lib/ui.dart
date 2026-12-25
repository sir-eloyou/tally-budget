import 'package:material_ui/material_ui.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'api.dart';

const ink = Color(0xff152a32),
    muted = Color(0xff62737d),
    border = Color(0xffe2e8e9),
    teal = Color(0xff067965),
    mint = Color(0xff129984),
    pale = Color(0xffe4f6ef),
    gold = Color(0xfff5b34d),
    slate = Color(0xff99a9bf),
    danger = Color(0xffb73e3e),
    paper = Color(0xfff6f8f9),
    white = Colors.white;
const semibold = FontWeight.w600, bold = FontWeight.w700;
const heading = TextStyle(
  fontSize: 18,
  fontWeight: bold,
  letterSpacing: -.55,
  color: ink,
);
const small = TextStyle(fontSize: 13, color: muted, height: 1.4);
const rule = Divider(height: 1, thickness: 1, color: border);
const spinner = Center(
  child: Padding(
    padding: EdgeInsets.all(24),
    child: CircularProgressIndicator(strokeWidth: 2.5),
  ),
);
Widget gap(double n) => SizedBox(height: n, width: n);
BorderRadius radius([double n = 16]) => BorderRadius.circular(n);
final panelDecoration = BoxDecoration(
  color: white,
  borderRadius: radius(18),
  border: Border.all(color: border),
  boxShadow: const [
    BoxShadow(color: Color(0x060e2932), blurRadius: 10, offset: Offset(0, 3)),
  ],
);
ThemeData theme() {
  final scheme = ColorScheme.fromSeed(seedColor: teal)
      .copyWith(primary: teal, surface: white, onSurface: ink, outline: border);
  final shape = RoundedRectangleBorder(borderRadius: radius(10));
  const style = TextStyle(
    fontFamily: 'Inter',
    fontSize: 14,
    fontWeight: semibold,
    letterSpacing: -.15,
  );
  final outline = OutlineInputBorder(
    borderRadius: radius(10),
    borderSide: const BorderSide(color: Color(0xffd1dddc)),
  );
  return ThemeData(
    fontFamily: 'Inter',
    colorScheme: scheme,
    scaffoldBackgroundColor: paper,
    textTheme: Typography.material2021().black.apply(
      fontFamily: 'Inter',
      bodyColor: ink,
      displayColor: ink,
    ),
    iconTheme: const IconThemeData(color: muted, size: 20),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        visualDensity: VisualDensity.standard,
        backgroundColor: teal,
        foregroundColor: white,
        shape: shape,
        textStyle: style,
        minimumSize: const Size(48, 44),
        padding: const EdgeInsets.symmetric(horizontal: 18),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        visualDensity: VisualDensity.standard,
        foregroundColor: ink,
        backgroundColor: white,
        shape: shape,
        side: const BorderSide(color: Color(0xffd9e1e3)),
        textStyle: style,
        minimumSize: const Size(40, 44),
        padding: const EdgeInsets.symmetric(horizontal: 14),
      ),
    ),
    textButtonTheme: TextButtonThemeData(
      style: TextButton.styleFrom(textStyle: style, shape: shape),
    ),
    inputDecorationTheme: InputDecorationTheme(
      border: outline,
      enabledBorder: outline,
      focusedBorder: outline.copyWith(
        borderSide: const BorderSide(color: teal, width: 1.5),
      ),
      floatingLabelStyle: const TextStyle(color: teal),
      labelStyle: small.copyWith(fontSize: 14),
      filled: true,
      fillColor: white,
      contentPadding: const EdgeInsets.symmetric(horizontal: 15, vertical: 17),
    ),
    popupMenuTheme: PopupMenuThemeData(
      color: white,
      surfaceTintColor: Colors.transparent,
      elevation: 5,
      shape: shape,
      position: PopupMenuPosition.under,
    ),
    dialogTheme: DialogThemeData(
      backgroundColor: white,
      surfaceTintColor: Colors.transparent,
      shape: RoundedRectangleBorder(borderRadius: radius(20)),
    ),
  );
}

class Brand extends StatelessWidget {
  const Brand({super.key});
  @override
  Widget build(BuildContext context) => Row(
    mainAxisSize: MainAxisSize.min,
    children: [
      ClipRRect(
        borderRadius: radius(10),
        child: Image.asset('assets/brand.png', width: 37, height: 37),
      ),
      gap(10),
      const Text(
        'Tally Budget',
        style: TextStyle(
          fontSize: 21,
          fontWeight: bold,
          letterSpacing: -.95,
          color: ink,
        ),
      ),
    ],
  );
}

class Avatar extends StatelessWidget {
  final String name;
  const Avatar(this.name, {super.key});
  @override
  Widget build(BuildContext context) => CircleAvatar(
    radius: 19,
    backgroundColor: const Color(0xffd5f0e9),
    child: Text(
      name
          .trim()
          .split(RegExp(r'\s+'))
          .where((s) => s.isNotEmpty)
          .take(2)
          .map((s) => s.characters.first)
          .join()
          .toUpperCase(),
      style: const TextStyle(color: teal, fontWeight: bold, fontSize: 14),
    ),
  );
}

class CategoryIcon extends StatelessWidget {
  final String category;
  const CategoryIcon(this.category, {super.key});
  @override
  Widget build(BuildContext context) {
    final (icon, color, bg) = switch (category) {
      'Young Men' => (
        LucideIcons.tentTree,
        const Color(0xff2976bd),
        const Color(0xffe6f1ff),
      ),
      'Relief Society' => (
        LucideIcons.heartHandshake,
        const Color(0xff945ac9),
        const Color(0xfff3eaff),
      ),
      'Primary' => (
        LucideIcons.sun,
        const Color(0xffd77b16),
        const Color(0xfffff1d9),
      ),
      'Ward Activity' => (LucideIcons.usersRound, teal, pale),
      'Young Women' => (
        LucideIcons.flower2,
        const Color(0xffc65586),
        const Color(0xfffde9f0),
      ),
      'Elders Quorum' => (
        LucideIcons.handshake,
        const Color(0xff4464b8),
        const Color(0xffe8eeff),
      ),
      'Sunday School' => (LucideIcons.bookOpen, teal, pale),
      'Service Project' => (
        LucideIcons.sprout,
        const Color(0xff599034),
        const Color(0xffedf7df),
      ),
      _ => (LucideIcons.calendarDays, muted, paper),
    };
    return Container(
      width: 42,
      height: 42,
      decoration: BoxDecoration(color: bg, borderRadius: radius(12)),
      child: Icon(icon, color: color, size: 21),
    );
  }
}

class Status extends StatelessWidget {
  final String value;
  const Status(this.value, {super.key});
  @override
  Widget build(BuildContext context) {
    final (fg, bg, dot) = switch (value) {
      'approved' ||
      'verified' ||
      'reimbursed' => (const Color(0xff08755a), pale, const Color(0xff12a77d)),
      'planned' || 'submitted' => (
        const Color(0xffa7640a),
        const Color(0xfffff4db),
        const Color(0xffeca322),
      ),
      'rejected' => (danger, const Color(0xffffeeee), danger),
      _ => (
        const Color(0xff546376),
        const Color(0xffeef1f5),
        const Color(0xff8391a6),
      ),
    };
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(color: bg, borderRadius: radius(20)),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          CircleAvatar(radius: 3.3, backgroundColor: dot),
          gap(6),
          Text(
            statuses[value] ?? '${value[0].toUpperCase()}${value.substring(1)}',
            style: TextStyle(
              color: fg,
              fontSize: 12,
              fontWeight: semibold,
              letterSpacing: -.1,
            ),
          ),
        ],
      ),
    );
  }
}

Widget bar(double fraction, {bool light = false}) => LinearProgressIndicator(
  value: fraction.clamp(0, 1),
  minHeight: light ? 8 : 6,
  borderRadius: radius(9),
  color: light
      ? const Color(0xff86e8c0)
      : fraction > 1
      ? danger
      : mint,
  backgroundColor: light ? const Color(0x42ffffff) : const Color(0xffe9eeef),
);

void toast(BuildContext context, String message) {
  ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(
      SnackBar(
        content: Text(message),
        behavior: SnackBarBehavior.floating,
        width: MediaQuery.sizeOf(context).width < 460 ? null : 420,
      ),
    );
}

Widget problem(Object error, VoidCallback retry) => Center(
  child: Padding(
    padding: const EdgeInsets.all(24),
    child: Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Text('$error', textAlign: TextAlign.center),
        gap(12),
        OutlinedButton(onPressed: retry, child: const Text('Try again')),
      ],
    ),
  ),
);

Widget selectField(
  String label,
  String value,
  Iterable<String> options,
  ValueChanged<String> onChanged, {
  Map<String, String> labels = const {},
}) => DropdownButtonFormField<String>(
  initialValue: value,
  isExpanded: true,
  decoration: InputDecoration(labelText: label),
  items: [
    for (final key in options)
      DropdownMenuItem(
        value: key,
        child: Text(labels[key] ?? key, overflow: TextOverflow.ellipsis),
      ),
  ],
  onChanged: (s) {
    if (s != null) onChanged(s);
  },
);

/// Shared scrollable form. Keep input and server errors visible on failed saves.
class Editor extends StatefulWidget {
  final String title, action;
  final List<Widget> Function(BuildContext, VoidCallback) fields;
  final Future<void> Function() save;
  final bool destructive;
  const Editor(
    this.title,
    this.action,
    this.fields,
    this.save, {
    super.key,
    this.destructive = false,
  });
  Future<bool> open(BuildContext context) async =>
      await showDialog<bool>(
        context: context,
        barrierDismissible: false,
        builder: (_) => this,
      ) ??
      false;
  @override
  State<Editor> createState() => _EditorState();
}

class _EditorState extends State<Editor> {
  bool busy = false;
  String? error;
  Future<void> submit() async {
    setState(() {
      busy = true;
      error = null;
    });
    try {
      await widget.save();
      if (mounted) Navigator.pop(context, true);
    } catch (e) {
      if (mounted) {
        setState(() {
          error = '$e';
          busy = false;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) => PopScope(
    canPop: !busy,
    child: Dialog(
      insetPadding: const EdgeInsets.all(14),
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 480),
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(widget.title, style: heading.copyWith(fontSize: 21)),
              for (final field in widget.fields(
                context,
                () => setState(() {}),
              )) ...[gap(18), AbsorbPointer(absorbing: busy, child: field)],
              if (error != null) ...[
                gap(15),
                Text(error!, style: const TextStyle(color: danger)),
              ],
              gap(24),
              Wrap(
                alignment: WrapAlignment.end,
                spacing: 10,
                runSpacing: 6,
                children: [
                  TextButton(
                    onPressed: busy ? null : () => Navigator.pop(context),
                    child: const Text('Cancel'),
                  ),
                  FilledButton(
                    onPressed: busy ? null : submit,
                    style: widget.destructive
                        ? FilledButton.styleFrom(backgroundColor: danger)
                        : null,
                    child: Text(busy ? 'Saving…' : widget.action),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    ),
  );
}

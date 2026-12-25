import 'dart:math' as math;

import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'api.dart';
import 'ui.dart';

class Summary extends StatefulWidget {
  final List<Activity> activities;
  final String wardCurrency;
  final bool financial;
  final ValueChanged<String> onStatus;
  const Summary({
    super.key,
    required this.activities,
    required this.wardCurrency,
    required this.financial,
    required this.onStatus,
  });
  @override
  State<Summary> createState() => _SummaryState();
}

class _SummaryState extends State<Summary> {
  String? selected;
  bool hidden = false;
  Widget balance() => LayoutBuilder(
    builder: (context, box) {
      final codes = widget.activities.map((a) => a.currency).toSet();
      if (codes.isEmpty) codes.add(widget.wardCurrency);
      final code = codes.contains(selected)
          ? selected!
          : codes.contains(widget.wardCurrency)
          ? widget.wardCurrency
          : codes.first;
      final total = Totals.forCurrency(widget.activities, code);
      final narrow = box.maxWidth < 500;
      final inset = narrow ? 20.0 : 30.0;
      final percent = (total.fraction * 100).round();
      Widget amount(int value, double size) => FittedBox(
        fit: BoxFit.scaleDown,
        alignment: Alignment.centerLeft,
        child: Text(
          hidden ? '••••••' : money(value, code, compact: size < 25),
          style: TextStyle(
            color: white,
            fontSize: size,
            fontWeight: size > 25 ? bold : semibold,
            height: 1.2,
            letterSpacing: -size * .035,
          ),
        ),
      );
      Widget metric(String label, int value) => Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          FittedBox(
            fit: BoxFit.scaleDown,
            child: Text(
              label,
              style: const TextStyle(
                color: Color(0xffc3e5dd),
                fontSize: 13,
                fontWeight: FontWeight.w500,
              ),
            ),
          ),
          gap(5),
          amount(value, narrow ? 16 : 19),
        ],
      );
      return ClipRRect(
        borderRadius: radius(18),
        child: Stack(
          fit: StackFit.expand,
          children: [
            const ColoredBox(color: Color(0xff065a4e)),
            Image.asset(
              narrow ? 'assets/chapel-small.webp' : 'assets/chapel.webp',
              fit: BoxFit.fill,
              alignment: Alignment.centerRight,
            ),
            if (box.maxWidth < 620)
              const DecoratedBox(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    colors: [
                      Color(0x1504433a),
                      Color(0x8204433a),
                      Colors.transparent,
                    ],
                    stops: [0, .55, .74],
                  ),
                ),
              ),
            Padding(
              padding: EdgeInsets.symmetric(
                horizontal: inset,
                vertical: narrow ? 10 : 14,
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Row(
                    children: [
                      Flexible(
                        child: FittedBox(
                          fit: BoxFit.scaleDown,
                          child: Text(
                            'Remaining budget',
                            style: TextStyle(
                              fontSize: narrow ? 14 : 16,
                              fontWeight: FontWeight.w500,
                              color: white,
                              letterSpacing: -.25,
                            ),
                          ),
                        ),
                      ),
                      gap(4),
                      SizedBox.square(
                        dimension: 34,
                        child: IconButton(
                          tooltip: hidden ? 'Show amounts' : 'Hide amounts',
                          onPressed: () => setState(() => hidden = !hidden),
                          constraints: const BoxConstraints.tightFor(
                            width: 32,
                            height: 32,
                          ),
                          padding: EdgeInsets.zero,
                          icon: Icon(
                            hidden ? LucideIcons.eyeOff : LucideIcons.eye,
                            size: 17,
                            color: const Color(0xffcee6e0),
                          ),
                        ),
                      ),
                      if (codes.length > 1)
                        PopupMenuButton<String>(
                          tooltip: 'Currency',
                          onSelected: (v) => setState(() => selected = v),
                          itemBuilder: (_) => [
                            for (final c in codes)
                              PopupMenuItem(value: c, child: Text(c)),
                          ],
                          child: Container(
                            padding: const EdgeInsets.all(5),
                            decoration: BoxDecoration(
                              color: const Color(0xb3054c44),
                              borderRadius: radius(6),
                            ),
                            child: Text(
                              '$code ▾',
                              style: const TextStyle(
                                color: white,
                                fontSize: 12,
                              ),
                            ),
                          ),
                        ),
                    ],
                  ),
                  gap(5),
                  SizedBox(
                    width: box.maxWidth * (narrow ? .64 : .54),
                    child: amount(total.remaining, narrow ? 35 : 44),
                  ),
                  gap(narrow ? 18 : 23),
                  SizedBox(
                    width: math.min(348, box.maxWidth * (narrow ? .58 : .50)),
                    child: Row(
                      children: [
                        Expanded(child: bar(total.fraction, light: true)),
                        gap(12),
                        Text(
                          hidden ? '•••' : '$percent% spent',
                          style: const TextStyle(
                            color: white,
                            fontWeight: semibold,
                            fontSize: 12,
                          ),
                        ),
                      ],
                    ),
                  ),
                  gap(narrow ? 16 : 22),
                  SizedBox(
                    width: math.min(326, box.maxWidth * (narrow ? .62 : .51)),
                    child: Row(
                      children: [
                        Expanded(child: metric('Total budget', total.budget)),
                        Container(
                          width: 1,
                          height: 36,
                          color: Colors.white30,
                          margin: EdgeInsets.only(right: narrow ? 12 : 26),
                        ),
                        Expanded(child: metric('Total spent', total.spent)),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      );
    },
  );

  Widget chart() {
    final counts = [
      for (final key in statuses.keys)
        widget.activities.where((a) => a.status == key).length,
    ];
    final total = widget.activities.length;
    return LayoutBuilder(
      builder: (context, b) {
        final compact = b.maxWidth < 395;
        final size = math.min(150.0, b.maxWidth * .34);
        return Container(
          decoration: panelDecoration,
          padding: EdgeInsets.fromLTRB(
            compact ? 16 : 25,
            compact ? 15 : 21,
            compact ? 16 : 25,
            compact ? 14 : 20,
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const FittedBox(
                fit: BoxFit.scaleDown,
                child: Text('Activity status', style: heading),
              ),
              gap(8),
              Expanded(
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    SizedBox.square(
                      dimension: size,
                      child: CustomPaint(
                        painter: _Ring(counts),
                        child: Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Text(
                              '$total',
                              style: TextStyle(
                                fontSize: compact ? 24 : 32,
                                fontWeight: bold,
                                letterSpacing: -1.2,
                                height: 1.2,
                              ),
                            ),
                            Text(
                              total == 1 ? 'Activity' : 'Activities',
                              style: small.copyWith(
                                fontSize: compact ? 11 : 13,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                    SizedBox(width: b.maxWidth * .075),
                    Flexible(
                      child: ConstrainedBox(
                        constraints: const BoxConstraints(maxWidth: 240),
                        child: Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            for (final (i, key) in statuses.keys.indexed)
                              Material(
                                color: Colors.transparent,
                                child: InkWell(
                                  borderRadius: radius(8),
                                  onTap: () => widget.onStatus(key),
                                  child: Padding(
                                    padding: EdgeInsets.symmetric(
                                      horizontal: 4,
                                      vertical: compact ? 7 : 11,
                                    ),
                                    child: Row(
                                      children: [
                                        CircleAvatar(
                                          radius: 5,
                                          backgroundColor: _Ring.colors[i],
                                        ),
                                        gap(compact ? 7 : 11),
                                        Expanded(
                                          child: Text(
                                            statuses[key]!,
                                            style: TextStyle(
                                              color: const Color(0xff455861),
                                              fontSize: compact ? 13 : 14,
                                              fontWeight: FontWeight.w500,
                                            ),
                                          ),
                                        ),
                                        Text(
                                          '${counts[i]}',
                                          style: const TextStyle(
                                            fontSize: 15,
                                            fontWeight: bold,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                ),
                              ),
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, b) {
      if (!widget.financial) return SizedBox(height: 230, child: chart());
      if (b.maxWidth < 870) {
        return Column(
          children: [
            SizedBox(height: b.maxWidth < 500 ? 216 : 248, child: balance()),
            gap(16),
            SizedBox(height: b.maxWidth < 395 ? 196 : 235, child: chart()),
          ],
        );
      }
      return SizedBox(
        height: 248,
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Expanded(flex: 59, child: balance()),
            gap(22),
            Expanded(flex: 41, child: chart()),
          ],
        ),
      );
    },
  );
}

class _Ring extends CustomPainter {
  static const colors = [mint, gold, slate];
  final List<int> counts;
  _Ring(this.counts);
  @override
  void paint(Canvas canvas, Size size) {
    final total = counts.fold(0, (x, y) => x + y);
    final width = size.width * .109;
    final paint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = width
      ..strokeCap = StrokeCap.butt;
    final rect = (Offset.zero & size).deflate(width / 2);
    if (total == 0) {
      canvas.drawOval(rect, paint..color = border);
      return;
    }
    double start = -math.pi / 2;
    for (final (i, n) in counts.indexed) {
      final sweep = n / total * 2 * math.pi;
      final gap = n == total ? 0.0 : math.min(.048, sweep * .25);
      if (n > 0) {
        canvas.drawArc(
          rect,
          start + gap / 2,
          sweep - gap,
          false,
          paint..color = colors[i],
        );
      }
      start += sweep;
    }
  }

  @override
  bool shouldRepaint(_Ring old) => old.counts != counts;
}

class Activities extends StatelessWidget {
  final List<Activity> items;
  final ValueChanged<Activity> onOpen;
  final VoidCallback? onAll;
  final bool financial;
  const Activities(
    this.items, {
    super.key,
    required this.onOpen,
    this.onAll,
    required this.financial,
  });
  Widget identity(Activity a, {bool mobile = false}) => Row(
    children: [
      CategoryIcon(a.category),
      gap(13),
      Expanded(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              a.name,
              style: const TextStyle(
                fontSize: 14.5,
                letterSpacing: -.25,
                fontWeight: semibold,
              ),
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
            ),
            gap(3),
            Text(mobile ? day(a.startDate) : a.category, style: small),
          ],
        ),
      ),
    ],
  );
  Widget tableRow(Activity? a) {
    const label = TextStyle(
      fontSize: 12.5,
      letterSpacing: .1,
      color: muted,
      fontWeight: semibold,
    );
    const numeric = TextStyle(
      fontSize: 14,
      fontWeight: semibold,
      letterSpacing: -.2,
    );
    Widget cell(int flex, String name, Widget? content) => Expanded(
      flex: flex,
      child: Padding(
        padding: const EdgeInsets.only(right: 12),
        child: Align(
          alignment: Alignment.centerLeft,
          child: content ?? Text(name, style: label),
        ),
      ),
    );
    return Container(
      padding: EdgeInsets.symmetric(
        horizontal: 26,
        vertical: a == null ? 13 : 16,
      ),
      color: a == null ? const Color(0xfff8fafb) : null,
      child: Row(
        children: [
          cell(32, 'Activity', a == null ? null : identity(a)),
          cell(
            18,
            'Date',
            a == null
                ? null
                : Text(
                    day(a.startDate),
                    style: const TextStyle(
                      fontSize: 14,
                      color: Color(0xff455861),
                    ),
                  ),
          ),
          cell(17, 'Status', a == null ? null : Status(a.status)),
          if (financial) ...[
            cell(
              15,
              'Budget',
              a?.budget == null
                  ? null
                  : Text(
                      money(a!.budget!, a.currency, compact: true),
                      style: numeric,
                    ),
            ),
            cell(
              18,
              'Spent',
              a == null
                  ? null
                  : LayoutBuilder(
                      builder: (context, b) => Row(
                        children: [
                          Expanded(
                            child: FittedBox(
                              fit: BoxFit.scaleDown,
                              alignment: Alignment.centerLeft,
                              child: Text(
                                money(a.spent, a.currency, compact: true),
                                style: numeric,
                              ),
                            ),
                          ),
                          gap(12),
                          SizedBox(width: b.maxWidth * .43, child: bar(a.used)),
                          gap(8),
                        ],
                      ),
                    ),
            ),
          ],
          SizedBox(
            width: 20,
            child: a == null
                ? null
                : const Icon(
                    LucideIcons.chevronRight,
                    size: 18,
                    color: Color(0xff82929c),
                  ),
          ),
        ],
      ),
    );
  }

  Widget mobileRow(Activity a) => Padding(
    padding: const EdgeInsets.all(16),
    child: Column(
      children: [
        Row(
          children: [
            Expanded(child: identity(a, mobile: true)),
            gap(5),
            Status(a.status),
          ],
        ),
        if (a.budget != null) ...[
          gap(13),
          Row(
            children: [
              Flexible(
                flex: 2,
                child: Text(
                  '${money(a.spent, a.currency, compact: true)} of ${money(a.budget!, a.currency, compact: true)}',
                  style: small,
                ),
              ),
              gap(14),
              Expanded(child: bar(a.used)),
            ],
          ),
        ],
      ],
    ),
  );
  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, b) {
      final narrow = b.maxWidth < 790;
      return Container(
        decoration: panelDecoration,
        clipBehavior: Clip.antiAlias,
        child: Material(
          color: Colors.transparent,
          child: Column(
            children: [
              Padding(
                padding: EdgeInsets.symmetric(
                  horizontal: narrow ? 15 : 25,
                  vertical: narrow ? 8 : 12,
                ),
                child: Row(
                  children: [
                    Expanded(
                      child: Text(
                        onAll == null
                            ? 'Activities (${items.length})'
                            : 'Recent activities',
                        style: heading.copyWith(fontSize: narrow ? 16 : 18),
                      ),
                    ),
                    if (onAll != null)
                      TextButton(
                        onPressed: onAll,
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const Text('View all'),
                            gap(8),
                            const Icon(LucideIcons.arrowRight, size: 17),
                          ],
                        ),
                      ),
                  ],
                ),
              ),
              if (items.isEmpty)
                const Padding(
                  padding: EdgeInsets.all(36),
                  child: Text('No activities to show.', style: small),
                )
              else ...[
                if (!narrow) ...[rule, tableRow(null)],
                for (final a in items) ...[
                  rule,
                  InkWell(
                    onTap: () => onOpen(a),
                    child: narrow ? mobileRow(a) : tableRow(a),
                  ),
                ],
              ],
            ],
          ),
        ),
      );
    },
  );
}

import 'package:file_selector/file_selector.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:share_plus/share_plus.dart';

import 'api.dart';
import 'ui.dart';

Widget _date(
  BuildContext context,
  String label,
  DateTime? value,
  ValueChanged<DateTime?> set,
) {
  return OutlinedButton.icon(
    onPressed: () async {
      final picked = await showDatePicker(
        context: context,
        initialDate: value ?? DateTime.now(),
        firstDate: DateTime(2000),
        lastDate: DateTime(2100, 12, 31),
      );
      if (picked != null && context.mounted) set(picked);
    },
    icon: const Icon(LucideIcons.calendarDays, size: 17),
    label: Text(value == null ? label : '$label: ${day(iso(value))}'),
  );
}

Widget _input(
  String label,
  ValueChanged<String> onChange, {
  bool number = false,
  int lines = 1,
  int limit = 80,
}) => TextField(
  onChanged: onChange,
  keyboardType: number
      ? const TextInputType.numberWithOptions(decimal: true)
      : null,
  maxLines: lines,
  maxLength: limit,
  decoration: InputDecoration(labelText: label, counterText: ''),
);

Future<Activity?> newActivity(
  BuildContext context,
  Api api,
  Json user,
  String currency,
  int year,
) async {
  final now = DateTime.now();
  final categories = user['role'] == 'leader'
      ? [user['organization'] as String]
      : ['Ward Activity', ...organizations, 'Service Project', 'Other'];
  String name = '', description = '', amount = '', category = categories.first;
  DateTime start = now.year == year ? now : DateTime(year);
  DateTime? end;
  Activity? created;
  await Editor(
    'New activity',
    'Create activity',
    (ctx, redraw) => [
      _input('Activity name', (v) => name = v),
      selectField('Category', category, categories, (v) => category = v),
      Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(child: _input('Budget', (v) => amount = v, number: true)),
          gap(12),
          SizedBox(
            width: 112,
            child: selectField(
              'Currency',
              currency,
              symbols.keys,
              (v) => currency = v,
            ),
          ),
        ],
      ),
      _date(ctx, 'Start', start, (v) {
        start = v!;
        redraw();
      }),
      Row(
        children: [
          Expanded(
            child: _date(
              ctx,
              end == null ? 'Add end date (optional)' : 'End',
              end,
              (v) {
                end = v;
                redraw();
              },
            ),
          ),
          if (end != null)
            IconButton(
              tooltip: 'Clear end date',
              onPressed: () {
                end = null;
                redraw();
              },
              icon: const Icon(LucideIcons.x),
            ),
        ],
      ),
      _input(
        'Description (optional)',
        (v) => description = v,
        lines: 2,
        limit: 280,
      ),
    ],
    () async {
      final result = await api.request(
        'activities',
        method: 'POST',
        body: {
          'name': name,
          'description': description,
          'category': category,
          'budget': amount.trim(),
          'currency': currency,
          'startDate': iso(start),
          'endDate': end == null ? '' : iso(end!),
        },
      );
      created = Activity(result['activity']);
    },
  ).open(context);
  return created;
}

Future<bool> _expense(BuildContext context, Api api, Activity activity) {
  const options = [
    'Refreshments',
    'Supplies',
    'Facility',
    'Transportation',
    'Program',
    'Other',
  ];
  String title = '', note = '', amount = '', category = options.first;
  DateTime date = DateTime.now();
  XFile? receipt;
  return Editor(
    'Log expense',
    'Submit expense',
    (ctx, redraw) => [
      Text(activity.name, style: small),
      _input('Expense title', (v) => title = v),
      _input('Amount (${activity.currency})', (v) => amount = v, number: true),
      selectField('Category', category, options, (v) => category = v),
      _date(ctx, 'Date', date, (v) {
        date = v!;
        redraw();
      }),
      OutlinedButton.icon(
        icon: const Icon(LucideIcons.paperclip, size: 18),
        label: Text(
          receipt?.name ?? 'Attach receipt',
          overflow: TextOverflow.ellipsis,
        ),
        onPressed: () async {
          final file = await openFile(
            acceptedTypeGroups: const [
              XTypeGroup(
                label: 'Receipt',
                extensions: ['jpg', 'jpeg', 'png', 'webp', 'pdf'],
                uniformTypeIdentifiers: [
                  'public.jpeg',
                  'public.png',
                  'org.webmproject.webp',
                  'com.adobe.pdf',
                ],
              ),
            ],
          );
          if (file != null && ctx.mounted) {
            receipt = file;
            redraw();
          }
        },
      ),
      const Text('JPG, PNG, WebP or PDF · Up to 8 MB', style: small),
      _input('Note (optional)', (v) => note = v, limit: 240),
    ],
    () async {
      if (receipt == null) throw const ApiError('Please attach a receipt.');
      await api.request(
        'activities/${activity.id}/expenses',
        receipt: receipt,
        body: {
          'title': title,
          'category': category,
          'date': iso(date),
          'note': note,
          'amount': amount.trim(),
        },
      );
    },
  ).open(context);
}

class ActivityDialog extends StatefulWidget {
  final String id, role;
  final Api api;
  final VoidCallback onUpdate;
  const ActivityDialog({
    super.key,
    required this.id,
    required this.api,
    required this.role,
    required this.onUpdate,
  });
  @override
  State<ActivityDialog> createState() => _ActivityDialogState();
}

class _ActivityDialogState extends State<ActivityDialog> {
  Api get api => widget.api;
  String get path => 'activities/${widget.id}';
  late Future<Json> future = api.request(path);
  void reload() => setState(() => future = api.request(path));
  void changed() {
    widget.onUpdate();
    reload();
  }

  Future<void> action(
    String label,
    String text,
    String action, {
    String? expense,
  }) async {
    final delete = action == 'delete';
    String note = '';
    final result = await Editor(
      '$label?',
      label,
      (_, _) => [
        Text(text),
        if (action == 'reject')
          _input('Reason for rejection', (v) => note = v, limit: 240, lines: 2),
      ],
      () async {
        await api.request(
          expense == null ? path : 'expenses/$expense',
          method: delete ? 'DELETE' : 'PATCH',
          body: delete ? null : {'action': action, 'note': note},
        );
      },
      destructive: delete || action == 'reject',
    ).open(context);
    if (!mounted || !result) return;
    if (delete && expense == null) {
      widget.onUpdate();
      Navigator.pop(context);
    } else {
      changed();
    }
  }

  Future<void> receipt(Json data) async {
    final bytes = api.receipt(data['id']);
    await showDialog<void>(
      context: context,
      builder: (context) => Dialog(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 640),
          child: Padding(
            padding: const EdgeInsets.all(18),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        data['fileName'],
                        overflow: TextOverflow.ellipsis,
                        style: heading,
                      ),
                    ),
                    const CloseButton(),
                  ],
                ),
                Flexible(
                  child: FutureBuilder(
                    future: bytes,
                    builder: (ctx, snapshot) {
                      if (snapshot.hasError) {
                        return Padding(
                          padding: const EdgeInsets.all(20),
                          child: Text('${snapshot.error}'),
                        );
                      }
                      if (!snapshot.hasData) return spinner;
                      return Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          if (data['mimeType'] != 'application/pdf')
                            Flexible(
                              child: InteractiveViewer(
                                maxScale: 6,
                                child: Image.memory(snapshot.data!),
                              ),
                            )
                          else
                            const Padding(
                              padding: EdgeInsets.all(25),
                              child: Icon(LucideIcons.fileText, size: 56),
                            ),
                          gap(14),
                          FilledButton.icon(
                            onPressed: () async {
                              final box = ctx.findRenderObject() as RenderBox;
                              try {
                                await SharePlus.instance.share(
                                  ShareParams(
                                    sharePositionOrigin:
                                        box.localToGlobal(Offset.zero) &
                                        box.size,
                                    files: [
                                      XFile.fromData(
                                        snapshot.data!,
                                        mimeType: data['mimeType'],
                                      ),
                                    ],
                                    fileNameOverrides: [data['fileName']],
                                  ),
                                );
                              } catch (_) {
                                if (ctx.mounted) {
                                  toast(ctx, 'Could not save receipt.');
                                }
                              }
                            },
                            icon: const Icon(LucideIcons.download, size: 17),
                            label: const Text('Share or save receipt'),
                          ),
                        ],
                      );
                    },
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget expenseRow(Json e, Activity a, bool review) {
    final id = e['id'] as String;
    final status = e['status'] as String;
    final title = '${e['title']} · ${money(e['amountCents'], a.currency)}';
    final removable =
        widget.role != 'leader' ||
        (a.status != 'closed' && ['submitted', 'rejected'].contains(status));
    return Padding(
      padding: const EdgeInsets.only(top: 16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          rule,
          gap(16),
          Wrap(
            spacing: 12,
            runSpacing: 6,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              Text(title, style: const TextStyle(fontWeight: semibold)),
              Status(status),
            ],
          ),
          gap(5),
          Text('${day(e['date'])} · ${e['category']}', style: small),
          if (e['note'] != '') Text(e['note'], style: small),
          if (e['reviewNote'] != '')
            Text('Review: ${e['reviewNote']}', style: small),
          Wrap(
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              TextButton.icon(
                onPressed: () => receipt(e['receipt']),
                icon: const Icon(LucideIcons.receipt, size: 16),
                label: const Text('Receipt'),
              ),
              if (review && status != 'reimbursed') ...[
                if (status == 'verified')
                  TextButton(
                    onPressed: () => action(
                      'Mark reimbursed',
                      title,
                      'reimburse',
                      expense: id,
                    ),
                    child: const Text('Reimburse'),
                  )
                else
                  TextButton(
                    onPressed: () =>
                        action('Verify expense', title, 'verify', expense: id),
                    child: const Text('Verify'),
                  ),
                if (status != 'rejected')
                  TextButton(
                    onPressed: () =>
                        action('Reject expense', title, 'reject', expense: id),
                    child: const Text('Reject'),
                  ),
              ],
              if (removable)
                IconButton(
                  tooltip: 'Remove expense',
                  onPressed: () => action(
                    'Remove expense',
                    '$title\nThis also removes the receipt.',
                    'delete',
                    expense: id,
                  ),
                  icon: const Icon(LucideIcons.trash2, size: 17, color: danger),
                ),
            ],
          ),
        ],
      ),
    );
  }

  Widget content(Json data) {
    final a = Activity(data['activity']);
    final p = data['permissions'];
    final expenses = rows(data['activity']['expenses'] ?? []);
    return SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(24, 6, 24, 25),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              CategoryIcon(a.category),
              gap(12),
              Expanded(
                child: Text(a.name, style: heading.copyWith(fontSize: 22)),
              ),
            ],
          ),
          gap(15),
          Text(
            '${a.category}  ·  ${day(a.startDate)}${a.endDate == null ? '' : ' – ${day(a.endDate!)}'}',
            style: small,
          ),
          if (a.description.isNotEmpty) ...[gap(10), Text(a.description)],
          if (p['canViewFinancials']) ...[
            gap(20),
            Container(
              padding: const EdgeInsets.all(18),
              decoration: BoxDecoration(color: paper, borderRadius: radius(14)),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text(
                    '${money(a.budget! - a.spent, a.currency)} remaining',
                    style: heading,
                  ),
                  gap(12),
                  bar(a.used),
                  gap(10),
                  Text(
                    '${money(a.spent, a.currency)} spent of ${money(a.budget!, a.currency)}',
                    style: small,
                  ),
                  if (a.pending > 0)
                    Text(
                      '${money(a.pending, a.currency)} pending review',
                      style: small,
                    ),
                ],
              ),
            ),
            gap(16),
            Wrap(
              spacing: 10,
              runSpacing: 8,
              children: [
                if (p['canApproveActivity'])
                  FilledButton(
                    onPressed: () => action(
                      'Approve activity',
                      'Approve the ${money(a.budget!, a.currency)} budget for ${a.name}?',
                      'approve',
                    ),
                    child: const Text('Approve activity'),
                  ),
                if (p['canLogExpense'])
                  FilledButton.icon(
                    onPressed: () async {
                      if (await _expense(context, api, a) && mounted) changed();
                    },
                    icon: const Icon(LucideIcons.plus, size: 17),
                    label: const Text('Log expense'),
                  ),
                if (p['canCloseActivity'])
                  OutlinedButton(
                    onPressed: () => action(
                      'Close activity',
                      'No more expenses can be logged for ${a.name}.',
                      'close',
                    ),
                    child: const Text('Close activity'),
                  ),
              ],
            ),
            gap(22),
            Text('Expenses (${expenses.length})', style: heading),
            if (expenses.isEmpty) ...[
              gap(10),
              const Text('No expenses logged.', style: small),
            ],
            for (final e in expenses) expenseRow(e, a, p['canReviewExpense']),
            if (p['canDeleteActivity']) ...[
              gap(20),
              rule,
              gap(12),
              Align(
                alignment: Alignment.centerLeft,
                child: TextButton.icon(
                  style: TextButton.styleFrom(foregroundColor: danger),
                  onPressed: () => action(
                    'Delete activity',
                    'Permanently delete ${a.name} and all associated expenses and receipts?',
                    'delete',
                  ),
                  icon: const Icon(LucideIcons.trash2, size: 16),
                  label: const Text('Delete activity'),
                ),
              ),
            ],
          ],
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) => Dialog(
    insetPadding: const EdgeInsets.all(14),
    child: ConstrainedBox(
      constraints: const BoxConstraints(maxWidth: 570),
      child: FutureBuilder(
        future: future,
        builder: (context, s) {
          return Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(24, 10, 10, 6),
                child: Row(
                  children: [
                    if (s.hasData) Status(s.data!['activity']['status']),
                    const Spacer(),
                    const CloseButton(),
                  ],
                ),
              ),
              Flexible(
                child: s.hasError
                    ? problem(s.error!, reload)
                    : s.connectionState != ConnectionState.done
                    ? spinner
                    : content(s.data!),
              ),
            ],
          );
        },
      ),
    ),
  );
}

import 'package:flutter/material.dart';
import 'expense_form_screen.dart';
import 'package:provider/provider.dart';
import '../core/api_client.dart';
import '../core/auth_controller.dart';
import '../models/models.dart';
import '../utils/currency.dart';
import '../utils/format.dart';
import '../utils/permissions.dart';

class ActivityDetailScreen extends StatefulWidget {
  final String activityId;
  const ActivityDetailScreen({super.key, required this.activityId});
  @override
  State<ActivityDetailScreen> createState() => _ActivityDetailScreenState();
}

class _ActivityDetailScreenState extends State<ActivityDetailScreen> {
  Activity? _activity;
  List<Expense> _expenses = [];
  List<AuditEntry> _audit = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    final api = context.read<ApiClient>();
    final r = await api.get('/api/activities/${widget.activityId}');
    if (r.ok) {
      final j = r.json() as Map<String, dynamic>;
      _activity = Activity.fromJson(j['activity'] as Map<String, dynamic>);
      _expenses = (j['activity']['expenses'] != null)
          ? (j['activity']['expenses'] as List).map((e) => Expense.fromJson(e as Map<String, dynamic>)).toList()
          : [];
      _audit = (j['audit'] as List? ?? []).map((e) => AuditEntry.fromJson(e as Map<String, dynamic>)).toList();
    }
    if (mounted) setState(() => _loading = false);
  }

  Future<void> _action(String action) async {
    final api = context.read<ApiClient>();
    final r = await api.patch('/api/activities/${widget.activityId}', body: {'action': action});
    if (r.ok) _load();
    else {
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text((r.json() as Map?)?['error']?.toString() ?? 'Failed')));
    }
  }

  Future<void> _reviewExpense(String expenseId, String action, {String note = ''}) async {
    final api = context.read<ApiClient>();
    final r = await api.patch('/api/expenses/$expenseId', body: {'action': action, 'note': note});
    if (r.ok) _load();
    else {
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text((r.json() as Map?)?['error']?.toString() ?? 'Failed')));
    }
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthController>();
    final user = auth.user!;
    if (_loading) return const Scaffold(body: Center(child: CircularProgressIndicator()));
    final a = _activity;
    if (a == null) return const Scaffold(body: Center(child: Text('Not found')));
    final showFinancials = canViewActivityFinancials(user, a);
    return Scaffold(
      appBar: AppBar(title: Text(a.name)),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Text(activityCatLabel(a.category)),
          Text('Status: ${a.status.name}'),
          Text('Dates: ${formatDateRange(a.startDate, a.endDate)}'),
          if (showFinancials) ...[
            const SizedBox(height: 8),
            Text('Budget: ${formatCurrency(a.budgetCents, a.currency)}'),
            Text('Spent: ${formatCurrency(a.spentCents ?? 0, a.currency)}'),
            const SizedBox(height: 8),
            if (canApproveActivity(user) && a.status == ActivityStatus.planned)
              FilledButton(onPressed: () => _action('approve'), child: const Text('Approve budget')),
            if (canCloseActivity(user) && a.status == ActivityStatus.approved)
              FilledButton(onPressed: () => _action('close'), child: const Text('Close activity')),
            const SizedBox(height: 16),
            Text('Expenses', style: Theme.of(context).textTheme.titleMedium),
            ..._expenses.map((e) => Card(
                  child: ListTile(
                    title: Text(e.title),
                    subtitle: Text('${formatCurrency(e.amountCents, a.currency)} · ${e.status.name}'),
                    trailing: showFinancials && canReviewExpense(user, a)
                        ? PopupMenuButton<String>(
                            onSelected: (v) {
                              if (v == 'verify') _reviewExpense(e.id, 'verify');
                              if (v == 'reject') _reviewExpense(e.id, 'reject', note: 'Rejected');
                              if (v == 'reimburse') _reviewExpense(e.id, 'reimburse');
                            },
                            itemBuilder: (_) => [
                              const PopupMenuItem(value: 'verify', child: Text('Verify')),
                              const PopupMenuItem(value: 'reject', child: Text('Reject')),
                              const PopupMenuItem(value: 'reimburse', child: Text('Reimburse')),
                            ],
                          )
                        : null,
                  ),
                )),
            if (canLogExpense(user, a))
              Padding(
                padding: const EdgeInsets.only(top: 8),
                child: FilledButton.icon(
                  onPressed: () async {
                    final created = await Navigator.push(context, MaterialPageRoute(builder: (_) => ExpenseFormScreen(activityId: a.id, currency: a.currency)));
                    if (created == true) _load();
                  },
                  icon: const Icon(Icons.add),
                  label: const Text('Add expense'),
                ),
              ),
          ],
        ],
      ),
    );
  }
}

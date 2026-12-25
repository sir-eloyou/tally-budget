import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../core/api_client.dart';
import '../core/auth_controller.dart';
import '../models/models.dart';
import '../utils/format.dart';

class BudgetScreen extends StatefulWidget {
  const BudgetScreen({super.key});
  @override
  State<BudgetScreen> createState() => _BudgetScreenState();
}

class _BudgetScreenState extends State<BudgetScreen> {
  List<OrgBudgetSummary> _rows = [];
  bool _canEdit = false;
  int _year = DateTime.now().year;
  String _currency = 'USD';
  bool _loading = true;
  bool _busy = false;
  final Map<String, TextEditingController> _controllers = {};

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    final api = context.read<ApiClient>();
    final r = await api.get('/api/allocations');
    if (r.ok) {
      final j = r.json() as Map<String, dynamic>;
      _year = (j['year'] as num).toInt();
      _currency = j['wardCurrency'] as String;
      _canEdit = j['canEdit'] as bool;
      _rows = (j['rows'] as List).map((e) => OrgBudgetSummary.fromJson(e as Map<String, dynamic>)).toList();
      for (final row in _rows) {
        _controllers.putIfAbsent(row.organization, () => TextEditingController(text: row.allocatedCents == null ? '' : (row.allocatedCents! / 100).toString()));
      }
    }
    if (mounted) setState(() => _loading = false);
  }

  Future<void> _save() async {
    setState(() => _busy = true);
    final api = context.read<ApiClient>();
    final amounts = <String, dynamic>{};
    for (final row in _rows) {
      final t = _controllers[row.organization]!.text.trim();
      amounts[row.organization] = t.isEmpty ? null : t;
    }
    final r = await api.put('/api/allocations', body: {'year': _year, 'amounts': amounts});
    setState(() => _busy = false);
    if (r.ok) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Saved')));
      _load();
    } else {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text((r.json() as Map?)?['error']?.toString() ?? 'Failed')));
    }
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthController>();
    if (_loading) return const Scaffold(body: Center(child: CircularProgressIndicator()));
    return Scaffold(
      appBar: AppBar(title: Text('Budget $_year')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          ..._rows.map((row) => Card(
                child: Padding(
                  padding: const EdgeInsets.all(12),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(row.organization, style: const TextStyle(fontWeight: FontWeight.bold)),
                      Text('Budgeted: ${formatCurrency(row.budgetedCents, row.currency)} · Spent: ${formatCurrency(row.spentCents, row.currency)}'),
                      if (_canEdit)
                        TextField(
                          controller: _controllers[row.organization],
                          decoration: const InputDecoration(labelText: 'Allocation (dollars)'),
                          keyboardType: TextInputType.number,
                        ),
                      if (!_canEdit && row.allocatedCents != null)
                        Text('Allocated: ${formatCurrency(row.allocatedCents!, row.currency)}'),
                    ],
                  ),
                ),
              )),
          if (_canEdit)
            FilledButton(onPressed: _busy ? null : _save, child: _busy ? const CircularProgressIndicator() : const Text('Save allocations')),
        ],
      ),
    );
  }
}

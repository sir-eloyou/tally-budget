import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../core/api_client.dart';
import '../core/auth_controller.dart';
import '../models/models.dart';
import '../utils/format.dart';
import '../utils/permissions.dart';
import 'activity_detail_screen.dart';
import 'activity_form_screen.dart';
import 'budget_screen.dart';
import 'team_screen.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});
  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  List<Activity> _activities = [];
  List<OrgBudgetSummary> _orgSummaries = [];
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() { _loading = true; _error = null; });
    final ctx = context;
    final api = ctx.read<ApiClient>();
    try {
      final r = await api.get('/api/activities');
      if (r.ok) {
        final j = r.json() as Map<String, dynamic>;
        _activities = (j['activities'] as List).map((e) => Activity.fromJson(e as Map<String, dynamic>)).toList();
      } else {
        _error = 'Failed to load activities';
      }
      final alloc = await api.get('/api/allocations');
      if (alloc.ok) {
        final j = alloc.json() as Map<String, dynamic>;
        _orgSummaries = (j['rows'] as List).map((e) => OrgBudgetSummary.fromJson(e as Map<String, dynamic>)).toList();
      }
    } catch (e) {
      _error = e.toString();
    }
    if (ctx.mounted) setState(() => _loading = false);
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthController>();
    final user = auth.user!;
    return Scaffold(
      appBar: AppBar(
        title: const Text('Tally'),
        actions: [
          if (canViewFinancials(user)) IconButton(icon: const Icon(Icons.account_balance), onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const BudgetScreen()))),
          if (canManageTeam(user)) IconButton(icon: const Icon(Icons.group), onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const TeamScreen()))),
          IconButton(icon: const Icon(Icons.logout), onPressed: () => auth.logout()),
        ],
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : RefreshIndicator(
              onRefresh: _load,
              child: ListView(
                padding: const EdgeInsets.all(16),
                children: [
                  Text('Hello, ${user.name}', style: Theme.of(context).textTheme.titleLarge),
                  const SizedBox(height: 8),
                  if (_error != null) Text(_error!, style: const TextStyle(color: Colors.red)),
                  if (_orgSummaries.isNotEmpty) ...[
                    const SizedBox(height: 8),
                    Text('Budget by organization', style: Theme.of(context).textTheme.titleMedium),
                    const SizedBox(height: 8),
                    ..._orgSummaries.map((s) => Card(
                          child: ListTile(
                            title: Text(s.organization),
                            subtitle: Text('Allocated: ${s.allocatedCents == null ? '—' : formatCurrency(s.allocatedCents!, s.currency)} · Spent: ${formatCurrency(s.spentCents, s.currency)}'),
                          ),
                        )),
                  ],
                  const SizedBox(height: 16),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text('Activities', style: Theme.of(context).textTheme.titleMedium),
                      if (user.role != Role.member)
                        FilledButton.icon(onPressed: () async {
                          final created = await Navigator.push(context, MaterialPageRoute(builder: (_) => const ActivityFormScreen()));
                          if (created == true) _load();
                        }, icon: const Icon(Icons.add), label: const Text('New')),
                    ],
                  ),
                  const SizedBox(height: 8),
                  if (_activities.isEmpty) const Text('No activities yet.'),
                  ..._activities.map((a) => Card(
                        child: ListTile(
                          title: Text(a.name),
                          subtitle: Text('${activityCatLabel(a.category)} · ${a.status.name}'),
                          trailing: canViewFinancials(user) ? Text(formatCurrency(a.spentCents ?? 0, a.currency)) : null,
                          onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => ActivityDetailScreen(activityId: a.id))),
                        ),
                      )),
                ],
              ),
            ),
    );
  }
}

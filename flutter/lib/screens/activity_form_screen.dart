import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../core/api_client.dart';
import '../models/models.dart';
import '../utils/format.dart';

class ActivityFormScreen extends StatefulWidget {
  const ActivityFormScreen({super.key});
  @override
  State<ActivityFormScreen> createState() => _ActivityFormScreenState();
}

class _ActivityFormScreenState extends State<ActivityFormScreen> {
  final _name = TextEditingController();
  final _desc = TextEditingController();
  final _budget = TextEditingController();
  String _category = 'Ward Activity';
  String _currency = 'USD';
  DateTime _start = DateTime.now();
  DateTime? _end;
  bool _busy = false;

  @override
  Widget build(BuildContext context) {
    final api = context.read<ApiClient>();
    return Scaffold(
      appBar: AppBar(title: const Text('New activity')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          TextField(controller: _name, decoration: const InputDecoration(labelText: 'Name')),
          const SizedBox(height: 12),
          TextField(controller: _desc, decoration: const InputDecoration(labelText: 'Description')),
          const SizedBox(height: 12),
          DropdownButtonFormField<String>(
            value: _category,
            items: activityCategories.map((c) => DropdownMenuItem(value: c, child: Text(c))).toList(),
            onChanged: (v) => setState(() => _category = v ?? _category),
            decoration: const InputDecoration(labelText: 'Category'),
          ),
          const SizedBox(height: 12),
          TextField(controller: _budget, decoration: const InputDecoration(labelText: 'Budget'), keyboardType: TextInputType.number),
          const SizedBox(height: 12),
          DropdownButtonFormField<String>(
            value: _currency,
            items: currencyCodes.map((c) => DropdownMenuItem(value: c, child: Text(c))).toList(),
            onChanged: (v) => setState(() => _currency = v ?? _currency),
            decoration: const InputDecoration(labelText: 'Currency'),
          ),
          const SizedBox(height: 12),
          ListTile(
            title: Text('Start: ${_start.toIso8601String().substring(0, 10)}'),
            trailing: const Icon(Icons.calendar_today),
            onTap: () async {
              final d = await showDatePicker(context: context, initialDate: _start, firstDate: DateTime(2020), lastDate: DateTime(2100));
              if (d != null) setState(() => _start = d);
            },
          ),
          FilledButton(
            onPressed: _busy ? null : () async {
              setState(() => _busy = true);
              final r = await api.post('/api/activities', body: {
                'name': _name.text.trim(),
                'description': _desc.text.trim(),
                'category': _category,
                'budget': _budget.text.trim(),
                'currency': _currency,
                'startDate': _start.toIso8601String().substring(0, 10),
              });
              setState(() => _busy = false);
              if (r.ok) {
                if (mounted) Navigator.pop(context, true);
              } else {
                ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text((r.json() as Map?)?['error']?.toString() ?? 'Failed')));
              }
            },
            child: _busy ? const CircularProgressIndicator() : const Text('Create'),
          ),
        ],
      ),
    );
  }
}

const activityCategories = [
  'Ward Activity', 'Relief Society', 'Elders Quorum', 'Young Women', 'Young Men', 'Primary', 'Sunday School', 'Service Project', 'Other',
];

const currencyCodes = [
  'USD','CAD','MXN','BRL','GBP','EUR','CHF','SEK','PLN','ZAR','GHS','NGN','KES','AUD','NZD','JPY','KRW','PHP','INR','TWD','HKD','SGD','CNY',
];

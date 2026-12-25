import 'package:flutter/material.dart';
import 'package:file_picker/file_picker.dart';
import 'package:image_picker/image_picker.dart';
import 'package:provider/provider.dart';
import '../core/api_client.dart';

class ExpenseFormScreen extends StatefulWidget {
  final String activityId;
  final String currency;
  const ExpenseFormScreen({super.key, required this.activityId, required this.currency});
  @override
  State<ExpenseFormScreen> createState() => _ExpenseFormScreenState();
}

class _ExpenseFormScreenState extends State<ExpenseFormScreen> {
  final _title = TextEditingController();
  final _amount = TextEditingController();
  final _note = TextEditingController();
  String _category = 'Supplies';
  DateTime _date = DateTime.now();
  List<int>? _fileBytes;
  String? _fileName;
  String _mime = 'image/jpeg';
  bool _busy = false;

  Future<void> _pickImage() async {
    final p = ImagePicker();
    final x = await p.pickImage(source: ImageSource.gallery);
    if (x == null) return;
    final b = await x.readAsBytes();
    setState(() { _fileBytes = b; _fileName = x.name; _mime = 'image/jpeg'; });
  }

  Future<void> _pickFile() async {
    final res = await FilePicker.platform.pickFiles(withData: true);
    if (res == null || res.files.isEmpty) return;
    final f = res.files.first;
    setState(() { _fileBytes = f.bytes?.toList(); _fileName = f.name; _mime = f.extension == 'pdf' ? 'application/pdf' : 'image/jpeg'; });
  }

  @override
  Widget build(BuildContext context) {
    final api = context.read<ApiClient>();
    return Scaffold(
      appBar: AppBar(title: const Text('New expense')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          TextField(controller: _title, decoration: const InputDecoration(labelText: 'Title')),
          const SizedBox(height: 12),
          TextField(controller: _amount, decoration: const InputDecoration(labelText: 'Amount'), keyboardType: TextInputType.number),
          const SizedBox(height: 12),
          DropdownButtonFormField<String>(
            value: _category,
            items: expenseCategories.map((c) => DropdownMenuItem(value: c, child: Text(c))).toList(),
            onChanged: (v) => setState(() => _category = v ?? _category),
            decoration: const InputDecoration(labelText: 'Category'),
          ),
          const SizedBox(height: 12),
          ListTile(
            title: Text('Date: ${_date.toIso8601String().substring(0, 10)}'),
            trailing: const Icon(Icons.calendar_today),
            onTap: () async {
              final d = await showDatePicker(context: context, initialDate: _date, firstDate: DateTime(2020), lastDate: DateTime(2100));
              if (d != null) setState(() => _date = d);
            },
          ),
          TextField(controller: _note, decoration: const InputDecoration(labelText: 'Note')),
          const SizedBox(height: 12),
          Row(children: [
            OutlinedButton(onPressed: _pickImage, child: const Text('Pick photo')),
            const SizedBox(width: 8),
            OutlinedButton(onPressed: _pickFile, child: const Text('Pick file')),
          ]),
          if (_fileName != null) Text('Selected: $_fileName'),
          const SizedBox(height: 12),
          FilledButton(
            onPressed: _busy ? null : () async {
              final ctx = context;
              if (_fileBytes == null) {
                ScaffoldMessenger.of(ctx).showSnackBar(const SnackBar(content: Text('Receipt required')));
                return;
              }
              setState(() => _busy = true);
              final r = await api.postMultipartBytes('/api/activities/${widget.activityId}/expenses', {
                'title': _title.text.trim(),
                'amount': _amount.text.trim(),
                'category': _category,
                'date': _date.toIso8601String().substring(0, 10),
                'note': _note.text.trim(),
              }, _fileBytes!, _fileName ?? 'receipt', _mime);
              if (!ctx.mounted) return;
              setState(() => _busy = false);
              if (r.ok) {
                Navigator.pop(ctx, true);
              } else {
                ScaffoldMessenger.of(ctx).showSnackBar(SnackBar(content: Text((r.json() as Map?)?['error']?.toString() ?? 'Failed')));
              }
            },
            child: _busy ? const CircularProgressIndicator() : const Text('Submit expense'),
          ),
        ],
      ),
    );
  }
}

const expenseCategories = ['Refreshments', 'Supplies', 'Facility', 'Transportation', 'Program', 'Other'];

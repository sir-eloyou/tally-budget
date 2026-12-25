import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../core/api_client.dart';
import '../core/auth_controller.dart';

class InviteAcceptScreen extends StatefulWidget {
  const InviteAcceptScreen({super.key});
  @override
  State<InviteAcceptScreen> createState() => _InviteAcceptScreenState();
}

class _InviteAcceptScreenState extends State<InviteAcceptScreen> {
  final _token = TextEditingController();
  final _name = TextEditingController();
  final _password = TextEditingController();
  bool _busy = false;

  @override
  Widget build(BuildContext context) {
    final api = context.read<ApiClient>();
    final auth = context.read<AuthController>();
    return Scaffold(
      appBar: AppBar(title: const Text('Accept invite')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          TextField(controller: _token, decoration: const InputDecoration(labelText: 'Invite token')),
          const SizedBox(height: 12),
          TextField(controller: _name, decoration: const InputDecoration(labelText: 'Your name')),
          const SizedBox(height: 12),
          TextField(controller: _password, decoration: const InputDecoration(labelText: 'Password (8+ chars)'), obscureText: true),
          const SizedBox(height: 12),
          FilledButton(
            onPressed: _busy ? null : () async {
              final ctx = context;
              setState(() => _busy = true);
              final r = await api.post('/api/invites/accept', body: {
                'token': _token.text.trim(),
                'name': _name.text.trim(),
                'password': _password.text,
              });
              if (!ctx.mounted) return;
              setState(() => _busy = false);
              if (r.ok) {
                final j = r.json() as Map<String, dynamic>;
                auth.user = null; // will init
                // set session already captured by api client
                await auth.init();
                if (ctx.mounted) Navigator.pop(ctx);
              } else {
                ScaffoldMessenger.of(ctx).showSnackBar(SnackBar(content: Text((r.json() as Map?)?['error']?.toString() ?? 'Failed')));
              }
            },
            child: _busy ? const CircularProgressIndicator() : const Text('Accept'),
          ),
        ],
      ),
    );
  }
}

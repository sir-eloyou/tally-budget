import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../core/auth_controller.dart';

class SetupScreen extends StatefulWidget {
  const SetupScreen({super.key});
  @override
  State<SetupScreen> createState() => _SetupScreenState();
}

class _SetupScreenState extends State<SetupScreen> {
  final _ward = TextEditingController();
  final _name = TextEditingController();
  final _email = TextEditingController();
  final _password = TextEditingController();
  String _role = 'bishopric';
  bool _busy = false;

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthController>();
    return Scaffold(
      body: Center(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(24),
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 460),
            child: Card(
              child: Padding(
                padding: const EdgeInsets.all(24),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text('Set up your ward', style: Theme.of(context).textTheme.headlineMedium),
                    const SizedBox(height: 16),
                    TextField(controller: _ward, decoration: const InputDecoration(labelText: 'Ward name')),
                    const SizedBox(height: 12),
                    TextField(controller: _name, decoration: const InputDecoration(labelText: 'Your name')),
                    const SizedBox(height: 12),
                    TextField(controller: _email, decoration: const InputDecoration(labelText: 'Email'), keyboardType: TextInputType.emailAddress),
                    const SizedBox(height: 12),
                    TextField(controller: _password, decoration: const InputDecoration(labelText: 'Password (8+ chars)'), obscureText: true),
                    const SizedBox(height: 12),
                    DropdownButtonFormField<String>(
                      value: _role,
                      items: const [
                        DropdownMenuItem(value: 'bishopric', child: Text('Bishopric')),
                        DropdownMenuItem(value: 'clerk', child: Text('Ward clerk')),
                      ],
                      onChanged: (v) => setState(() => _role = v ?? 'bishopric'),
                      decoration: const InputDecoration(labelText: 'Role'),
                    ),
                    const SizedBox(height: 12),
                    if (auth.error != null) Text(auth.error!, style: const TextStyle(color: Colors.red)),
                    const SizedBox(height: 12),
                    FilledButton(
                      onPressed: _busy ? null : () async {
                        setState(() => _busy = true);
                        await auth.setup(_ward.text.trim(), _name.text.trim(), _email.text.trim(), _password.text, _role);
                        setState(() => _busy = false);
                      },
                      child: _busy ? const CircularProgressIndicator() : const Text('Create ward'),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../core/api_client.dart';
import '../models/models.dart';

class TeamScreen extends StatefulWidget {
  const TeamScreen({super.key});
  @override
  State<TeamScreen> createState() => _TeamScreenState();
}

class _TeamScreenState extends State<TeamScreen> {
  List<PublicUser> _users = [];
  List<Invite> _invites = [];
  bool _loading = true;
  final _email = TextEditingController();
  String _role = 'member';
  String? _org;
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    final ctx = context;
    final api = ctx.read<ApiClient>();
    final u = await api.get('/api/users');
    final i = await api.get('/api/invites');
    if (u.ok) {
      _users = (u.json()['users'] as List).map((e) => PublicUser.fromJson(e as Map<String, dynamic>)).toList();
    }
    if (i.ok) {
      _invites = (i.json()['invites'] as List).map((e) => Invite.fromJson(e as Map<String, dynamic>)).toList();
    }
    if (ctx.mounted) setState(() => _loading = false);
  }

  Future<void> _invite() async {
    setState(() => _busy = true);
    final ctx = context;
    final api = ctx.read<ApiClient>();
    final body = <String, dynamic>{'email': _email.text.trim(), 'role': _role};
    if (_role == 'leader') body['organization'] = _org;
    final r = await api.post('/api/invites', body: body);
    if (!ctx.mounted) return;
    setState(() => _busy = false);
    if (r.ok) {
      final j = r.json() as Map<String, dynamic>;
      final token = j['invite']['token'] as String;
      if (ctx.mounted) ScaffoldMessenger.of(ctx).showSnackBar(SnackBar(content: Text('Invite token: $token')));
      _load();
    } else {
      if (ctx.mounted) ScaffoldMessenger.of(ctx).showSnackBar(SnackBar(content: Text((r.json() as Map?)?['error']?.toString() ?? 'Failed')));
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) return const Scaffold(body: Center(child: CircularProgressIndicator()));
    return Scaffold(
      appBar: AppBar(title: const Text('Team')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          const Text('Members', style: TextStyle(fontWeight: FontWeight.bold)),
          ..._users.map((u) => ListTile(title: Text(u.name), subtitle: Text('${u.email} · ${u.role.name}'))),
          const Divider(),
          const Text('Pending invites', style: TextStyle(fontWeight: FontWeight.bold)),
          ..._invites.map((i) => ListTile(title: Text(i.email), subtitle: Text('${i.role.name} · expires ${i.expiresAt}'))),
          const Divider(),
          const Text('Invite', style: TextStyle(fontWeight: FontWeight.bold)),
          TextField(controller: _email, decoration: const InputDecoration(labelText: 'Email')),
          DropdownButtonFormField<String>(
            value: _role,
            items: const [
              DropdownMenuItem(value: 'bishopric', child: Text('Bishopric')),
              DropdownMenuItem(value: 'clerk', child: Text('Ward clerk')),
              DropdownMenuItem(value: 'leader', child: Text('Organization leader')),
              DropdownMenuItem(value: 'member', child: Text('Member')),
            ],
            onChanged: (v) => setState(() => _role = v ?? 'member'),
            decoration: const InputDecoration(labelText: 'Role'),
          ),
          if (_role == 'leader')
            DropdownButtonFormField<String>(
              value: _org,
              items: const [
                DropdownMenuItem(value: 'Relief Society', child: Text('Relief Society')),
                DropdownMenuItem(value: 'Elders Quorum', child: Text('Elders Quorum')),
                DropdownMenuItem(value: 'Young Women', child: Text('Young Women')),
                DropdownMenuItem(value: 'Young Men', child: Text('Young Men')),
                DropdownMenuItem(value: 'Primary', child: Text('Primary')),
                DropdownMenuItem(value: 'Sunday School', child: Text('Sunday School')),
              ],
              onChanged: (v) => setState(() => _org = v),
              decoration: const InputDecoration(labelText: 'Organization'),
            ),
          FilledButton(onPressed: _busy ? null : _invite, child: _busy ? const CircularProgressIndicator() : const Text('Send invite')),
        ],
      ),
    );
  }
}

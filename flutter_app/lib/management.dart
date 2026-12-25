import 'package:flutter/services.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'api.dart';
import 'ui.dart';

class Budgets extends StatefulWidget {
  final Api api;
  final int year;
  const Budgets({super.key, required this.api, required this.year});
  @override
  State<Budgets> createState() => _BudgetsState();
}

class _BudgetsState extends State<Budgets> {
  Future<Json> load() => widget.api.request('allocations?year=${widget.year}');
  late Future<Json> future = load();
  void reload() => setState(() => future = load());
  Future<void> edit(List<Json> summaries, String code) async {
    final amounts = {
      for (final item in summaries)
        item['organization'] as String: item['allocatedCents'] == null
            ? ''
            : (item['allocatedCents'] / 100).toStringAsFixed(2) as String,
    };
    final ok = await Editor(
      'Allocations · ${widget.year}',
      'Save budgets',
      (_, _) => [
        Text(
          'Enter amounts in $code. A blank field clears that allocation.',
          style: small,
        ),
        for (final org in amounts.keys)
          TextFormField(
            initialValue: amounts[org],
            keyboardType: const TextInputType.numberWithOptions(decimal: true),
            onChanged: (value) => amounts[org] = value,
            decoration: InputDecoration(labelText: org),
          ),
      ],
      () async {
        await widget.api.request(
          'allocations',
          method: 'PUT',
          body: {'year': widget.year, 'amounts': amounts},
        );
      },
    ).open(context);
    if (mounted && ok) {
      reload();
      toast(context, 'Budget allocations saved.');
    }
  }

  @override
  Widget build(BuildContext context) => FutureBuilder(
    future: future,
    builder: (context, s) {
      if (s.hasError) return problem(s.error!, reload);
      if (!s.hasData) return spinner;
      final items = rows(s.data!['summaries']);
      final code = s.data!['currency'] as String;
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Wrap(
            alignment: WrapAlignment.spaceBetween,
            crossAxisAlignment: WrapCrossAlignment.center,
            runSpacing: 12,
            children: [
              const Text('Organization allocations', style: heading),
              if (s.data!['canEdit'])
                FilledButton.icon(
                  icon: const Icon(LucideIcons.pencil, size: 17),
                  onPressed: () => edit(items, code),
                  label: const Text('Edit allocations'),
                ),
            ],
          ),
          gap(18),
          LayoutBuilder(
            builder: (context, b) {
              final cols = b.maxWidth >= 1020
                  ? 3
                  : b.maxWidth >= 680
                  ? 2
                  : 1;
              return Wrap(
                spacing: 16,
                runSpacing: 16,
                children: [
                  for (final item in items)
                    Container(
                      width: (b.maxWidth - 16 * (cols - 1)) / cols,
                      padding: const EdgeInsets.all(22),
                      decoration: panelDecoration,
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              CategoryIcon(item['organization']),
                              gap(12),
                              Expanded(
                                child: Text(
                                  item['organization'],
                                  style: heading,
                                ),
                              ),
                            ],
                          ),
                          gap(20),
                          Text(
                            item['allocatedCents'] == null
                                ? 'No allocation'
                                : money(item['allocatedCents'], code),
                            style: heading.copyWith(fontSize: 23),
                          ),
                          gap(12),
                          bar(
                            item['allocatedCents'] == null
                                ? 0
                                : item['budgetedCents'] /
                                      item['allocatedCents'],
                          ),
                          gap(14),
                          Text(
                            '${money(item['budgetedCents'], code)} planned · ${item['activityCount']} ${item['activityCount'] == 1 ? 'activity' : 'activities'}',
                            style: small,
                          ),
                          gap(5),
                          Text(
                            '${money(item['spentCents'], code)} spent',
                            style: small,
                          ),
                          if (item['remainingToPlanCents'] != null) ...[
                            gap(12),
                            Text(
                              '${money(item['remainingToPlanCents'], code)} left to plan',
                              style: TextStyle(
                                color: item['remainingToPlanCents'] < 0
                                    ? danger
                                    : teal,
                                fontWeight: semibold,
                              ),
                            ),
                          ],
                        ],
                      ),
                    ),
                ],
              );
            },
          ),
        ],
      );
    },
  );
}

class Team extends StatefulWidget {
  final Api api;
  final String userId;
  const Team({super.key, required this.api, required this.userId});
  @override
  State<Team> createState() => _TeamState();
}

class _TeamState extends State<Team> {
  Future<List<Json>> load() =>
      Future.wait([widget.api.request('users'), widget.api.request('invites')]);
  late Future<List<Json>> future = load();
  void reload() => setState(() => future = load());
  Future<void> change([Json? person]) async {
    String role = person?['role'] ?? 'member',
        org = person?['organization'] ?? organizations.first,
        email = '';
    bool active = person?['active'] ?? true;
    String? link;
    final ok = await Editor(
      person == null ? 'Invite member' : 'Edit member',
      person == null ? 'Create invite' : 'Save changes',
      (_, redraw) => [
        if (person == null)
          TextField(
            keyboardType: TextInputType.emailAddress,
            onChanged: (s) => email = s,
            decoration: const InputDecoration(labelText: 'Email address'),
          )
        else
          Text(person['name'], style: heading),
        selectField('Role', role, roles.keys, (v) {
          role = v;
          redraw();
        }, labels: roles),
        if (role == 'leader')
          selectField('Organization', org, organizations, (v) => org = v),
        if (person != null)
          SwitchListTile(
            value: active,
            onChanged: (v) {
              active = v;
              redraw();
            },
            title: const Text('Active account'),
          ),
      ],
      () async {
        final body = {
          'role': role,
          'organization': role == 'leader' ? org : null,
        };
        if (person == null) {
          final result = await widget.api.request(
            'invites',
            method: 'POST',
            body: {...body, 'email': email},
          );
          link = '${Api.origin}/invite/${result['invite']['token']}';
        } else {
          await widget.api.request(
            'users/${person['id']}',
            method: 'PATCH',
            body: {...body, 'active': active},
          );
        }
      },
    ).open(context);
    if (!mounted || !ok) return;
    reload();
    if (link != null && mounted) {
      await showDialog<void>(
        context: context,
        builder: (ctx) => AlertDialog(
          title: const Text('Invitation ready'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('Send this private link to $email. It expires in 7 days.'),
              gap(14),
              SelectableText(link!),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx),
              child: const Text('Close'),
            ),
            FilledButton(
              onPressed: () async {
                await Clipboard.setData(ClipboardData(text: link!));
                if (ctx.mounted) Navigator.pop(ctx);
              },
              child: const Text('Copy link'),
            ),
          ],
        ),
      );
    }
  }

  Future<void> revoke(Json invitation) async {
    final ok = await Editor(
      'Revoke invitation?',
      'Revoke',
      (_, _) => [Text(invitation['email'])],
      () async {
        await widget.api.request(
          'invites/${invitation['id']}',
          method: 'DELETE',
        );
      },
      destructive: true,
    ).open(context);
    if (mounted && ok) reload();
  }

  String role(Json p) =>
      [roles[p['role']], p['organization']].whereType<String>().join(' · ');
  @override
  Widget build(BuildContext context) => FutureBuilder(
    future: future,
    builder: (context, s) {
      if (s.hasError) return problem(s.error!, reload);
      if (!s.hasData) return spinner;
      final people = rows(s.data!.first['users']),
          invites = rows(s.data!.last['invites']);
      return Container(
        decoration: panelDecoration,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Padding(
              padding: const EdgeInsets.all(18),
              child: Wrap(
                alignment: WrapAlignment.spaceBetween,
                runSpacing: 8,
                crossAxisAlignment: WrapCrossAlignment.center,
                children: [
                  Text('Members (${people.length})', style: heading),
                  FilledButton.icon(
                    onPressed: change,
                    icon: const Icon(LucideIcons.userPlus, size: 17),
                    label: const Text('Invite member'),
                  ),
                ],
              ),
            ),
            for (final p in people) ...[
              rule,
              ListTile(
                contentPadding: const EdgeInsets.symmetric(
                  horizontal: 18,
                  vertical: 8,
                ),
                leading: Avatar(p['name']),
                title: Text(
                  '${p['name']}${p['active'] ? '' : ' (inactive)'}',
                  style: const TextStyle(fontWeight: semibold),
                ),
                subtitle: Text('${p['email']}\n${role(p)}', style: small),
                trailing: p['id'] == widget.userId
                    ? const Text('You', style: small)
                    : IconButton(
                        tooltip: 'Edit member',
                        onPressed: () => change(p),
                        icon: const Icon(LucideIcons.pencil, size: 18),
                      ),
              ),
            ],
            if (invites.isNotEmpty) ...[
              rule,
              const Padding(
                padding: EdgeInsets.all(18),
                child: Text('Pending invitations', style: heading),
              ),
            ],
            for (final p in invites)
              ListTile(
                title: Text(p['email']),
                subtitle: Text('${role(p)} · Expires ${day(p['expiresAt'])}'),
                trailing: TextButton(
                  child: const Text('Revoke'),
                  onPressed: () => revoke(p),
                ),
              ),
          ],
        ),
      );
    },
  );
}

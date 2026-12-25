import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'api.dart';
import 'ui.dart';
import 'overview.dart';
import 'activity.dart';
import 'management.dart';

enum PageTab {
  overview('Overview', LucideIcons.layoutDashboard),
  activities('Activities', LucideIcons.calendarDays),
  budgets('Budgets', LucideIcons.wallet),
  team('Team', LucideIcons.users);

  final String name;
  final IconData icon;
  const PageTab(this.name, this.icon);
}

class Home extends StatefulWidget {
  final Api api;
  final Json account;
  final VoidCallback signOut;
  const Home({
    super.key,
    required this.api,
    required this.account,
    required this.signOut,
  });
  @override
  State<Home> createState() => _HomeState();
}

class _HomeState extends State<Home> {
  Api get api => widget.api;
  late Json account = widget.account;
  Json get user => account['user'];
  Json get flags => account['capabilities'];
  String get currency => account['ward']?['currency'] ?? 'PHP';
  List<PageTab> get tabs => [
    PageTab.overview,
    PageTab.activities,
    if (flags['canViewFinancials']) PageTab.budgets,
    if (flags['canManageTeam']) PageTab.team,
  ];
  PageTab tab = PageTab.overview;
  int year = DateTime.now().year;
  String status = '', query = '';
  bool pendingExpenses = false;
  bool loading = true, canCreate = false;
  Object? error;
  List<Activity> all = [];
  final search = TextEditingController();
  final scroll = ScrollController();
  int revision = 0;
  @override
  void initState() {
    super.initState();
    refresh(first: true);
  }

  @override
  void dispose() {
    search.dispose();
    scroll.dispose();
    super.dispose();
  }

  Future<void> refresh({bool first = false}) async {
    final version = ++revision;
    setState(() {
      error = null;
      loading = true;
    });
    try {
      final data = await Future.wait([
        api.request('activities'),
        if (!first) api.request('me'),
      ]);
      if (!mounted || version != revision) return;
      if (!first) account = data.last;
      if (!tabs.contains(tab)) tab = PageTab.overview;
      all = rows(data.first['activities']).map(Activity.new).toList();
      canCreate = data.first['permissions']['canCreateActivity'];
      if (first) year = data.first['year'];
    } catch (e) {
      if (mounted && version == revision) error = e;
    } finally {
      if (mounted && version == revision) setState(() => loading = false);
    }
  }

  void navigate(PageTab next, {String filter = '', bool pending = false}) {
    if (scroll.hasClients) scroll.jumpTo(0);
    setState(() {
      tab = next;
      status = filter;
      pendingExpenses = pending;
      query = '';
      search.clear();
    });
  }

  Future<void> create() async {
    final activity = await newActivity(context, api, user, currency, year);
    if (!mounted || activity == null) return;
    year = activity.year;
    navigate(PageTab.activities);
    toast(context, 'Activity created. Awaiting bishopric approval.');
    await refresh();
  }

  Future<void> detail(Activity a) async {
    bool updated = false;
    await showDialog<void>(
      context: context,
      builder: (_) => ActivityDialog(
        api: api,
        id: a.id,
        role: user['role'],
        onUpdate: () => updated = true,
      ),
    );
    if (mounted && updated) await refresh();
  }

  List<Activity> get annual => all.where((a) => a.year == year).toList();
  Widget header(bool mobile) {
    final planned = annual.where((a) => a.status == 'planned').length;
    final waiting = annual.where((a) => a.pending > 0).length;
    final hasAlerts = planned + waiting > 0;
    return Container(
      height: mobile ? 66 : 78,
      decoration: const BoxDecoration(
        color: white,
        border: Border(bottom: BorderSide(color: border)),
      ),
      child: frame(
        Row(
          children: [
            const Brand(),
            const Spacer(),
            if (!mobile) ...[
              for (final item in tabs)
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 6),
                  child: Material(
                    color: white,
                    child: InkWell(
                      onTap: () => navigate(item),
                      child: Container(
                        height: double.infinity,
                        padding: const EdgeInsets.symmetric(horizontal: 13),
                        decoration: BoxDecoration(
                          border: Border(
                            bottom: BorderSide(
                              color: item == tab ? teal : Colors.transparent,
                              width: 3,
                            ),
                          ),
                        ),
                        child: Row(
                          children: [
                            Icon(
                              item.icon,
                              size: 18,
                              color: item == tab ? teal : muted,
                            ),
                            gap(9),
                            Text(
                              item.name,
                              style: TextStyle(
                                fontSize: 14,
                                fontWeight: semibold,
                                color: item == tab ? teal : muted,
                                letterSpacing: -.2,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
              const Spacer(),
            ],
            if (flags['canViewFinancials'])
              PopupMenuButton<String>(
                tooltip: 'Notifications',
                icon: Badge(
                  isLabelVisible: hasAlerts,
                  backgroundColor: const Color(0xfff58b48),
                  child: const Icon(LucideIcons.bell, size: 21, color: ink),
                ),
                onSelected: (value) => navigate(
                  PageTab.activities,
                  filter: value == 'planned' ? value : '',
                  pending: value == 'expenses',
                ),
                itemBuilder: (_) => [
                  if (!hasAlerts)
                    PopupMenuItem(
                      enabled: false,
                      child: Text('All caught up for $year'),
                    ),
                  if (planned > 0)
                    PopupMenuItem(
                      value: 'planned',
                      child: Text('$planned awaiting approval · $year'),
                    ),
                  if (waiting > 0)
                    PopupMenuItem(
                      value: 'expenses',
                      child: Text(
                        'Expenses to review in $waiting ${waiting == 1 ? 'activity' : 'activities'}',
                      ),
                    ),
                ],
              ),
            if (!mobile)
              Container(
                height: 30,
                width: 1,
                color: border,
                margin: const EdgeInsets.symmetric(horizontal: 18),
              ),
            gap(4),
            PopupMenuButton<String>(
              tooltip: 'Account menu',
              onSelected: (value) {
                if (value == 'logout') {
                  widget.signOut();
                } else {
                  refresh();
                }
              },
              itemBuilder: (_) => [
                PopupMenuItem(
                  enabled: false,
                  child: Text(
                    '${user['name']} · ${roles[user['role']]}\n${user['email']}',
                    style: small,
                  ),
                ),
                const PopupMenuDivider(),
                const PopupMenuItem(
                  value: 'refresh',
                  child: Row(
                    children: [
                      Icon(LucideIcons.refreshCw, size: 17),
                      Text('   Refresh data'),
                    ],
                  ),
                ),
                const PopupMenuItem(
                  value: 'logout',
                  child: Row(
                    children: [
                      Icon(LucideIcons.logOut, size: 17),
                      Text('   Sign out'),
                    ],
                  ),
                ),
              ],
              child: Row(
                children: [
                  Avatar(user['name']),
                  if (!mobile) ...[
                    gap(11),
                    ConstrainedBox(
                      constraints: const BoxConstraints(maxWidth: 145),
                      child: Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            user['name'],
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              fontSize: 14,
                              fontWeight: semibold,
                              letterSpacing: -.35,
                            ),
                          ),
                          Text(
                            roles[user['role']]!,
                            style: small.copyWith(fontSize: 12),
                          ),
                        ],
                      ),
                    ),
                    gap(15),
                    const Icon(LucideIcons.chevronDown, size: 16),
                  ],
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget frame(Widget child) => Center(
    child: Container(
      constraints: const BoxConstraints(maxWidth: 1272),
      padding: EdgeInsets.symmetric(
        horizontal: MediaQuery.sizeOf(context).width < 700 ? 16 : 40,
      ),
      child: child,
    ),
  );
  Widget actions(bool narrow) {
    final now = DateTime.now().year;
    final years = {
      year,
      now,
      now + 1,
      now + 2,
      now - 1,
      now - 2,
      ...all.map((a) => a.year),
    }.toList()..sort((a, b) => b.compareTo(a));
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        if (tab != PageTab.team)
          PopupMenuButton<int>(
            tooltip: 'Budget year',
            initialValue: year,
            onSelected: (value) => setState(() => year = value),
            itemBuilder: (_) => [
              for (final value in years)
                PopupMenuItem(value: value, child: Text('$value')),
            ],
            child: Container(
              height: 44,
              padding: EdgeInsets.symmetric(horizontal: narrow ? 10 : 15),
              decoration: BoxDecoration(
                color: white,
                borderRadius: radius(10),
                border: Border.all(color: const Color(0xffd9e1e3)),
              ),
              child: Row(
                children: [
                  const Icon(LucideIcons.calendarDays, size: 17, color: ink),
                  gap(9),
                  Text('$year', style: const TextStyle(fontWeight: semibold)),
                  gap(10),
                  const Icon(LucideIcons.chevronDown, size: 15, color: ink),
                ],
              ),
            ),
          ),
        if (canCreate &&
            (tab == PageTab.overview || tab == PageTab.activities)) ...[
          if (narrow) const Spacer() else gap(12),
          FilledButton.icon(
            onPressed: create,
            icon: const Icon(LucideIcons.plus, size: 19),
            label: const Text('New activity'),
          ),
        ],
      ],
    );
  }

  Widget title(bool narrow) {
    final label = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          tab == PageTab.overview ? 'Ward overview' : tab.name,
          style: TextStyle(
            fontSize: narrow ? 26 : 32,
            fontWeight: bold,
            letterSpacing: -1.2,
            height: 1.2,
          ),
        ),
        gap(7),
        Row(
          children: [
            const Icon(LucideIcons.church, size: 16, color: muted),
            gap(7),
            Flexible(
              child: Text(
                account['ward']?['name'] ?? 'My ward',
                style: small.copyWith(
                  fontSize: 14,
                  fontWeight: FontWeight.w500,
                ),
              ),
            ),
          ],
        ),
      ],
    );
    if (narrow && tab != PageTab.team) {
      return Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [label, gap(16), actions(true)],
      );
    }
    return Row(
      children: [
        Expanded(child: label),
        actions(false),
      ],
    );
  }

  Widget body() {
    if (error != null) return problem(error!, refresh);
    if (loading) return spinner;
    switch (tab) {
      case PageTab.budgets:
        return Budgets(key: ValueKey((year, revision)), year: year, api: api);
      case PageTab.team:
        return Team(key: ValueKey(revision), api: api, userId: user['id']);
      case PageTab.overview:
        return Column(
          children: [
            Summary(
              key: ValueKey(year),
              activities: annual,
              wardCurrency: currency,
              financial: flags['canViewFinancials'],
              onStatus: (s) => navigate(PageTab.activities, filter: s),
            ),
            gap(24),
            Activities(
              annual.take(5).toList(),
              onOpen: detail,
              onAll: () => navigate(PageTab.activities),
              financial: flags['canViewFinancials'],
            ),
          ],
        );
      case PageTab.activities:
        final filtered = annual
            .where(
              (a) =>
                  (status.isEmpty || a.status == status) &&
                  (!pendingExpenses || a.pending > 0) &&
                  '${a.name} ${a.category}'.toLowerCase().contains(
                    query.toLowerCase(),
                  ),
            )
            .toList();
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Wrap(
              runSpacing: 10,
              spacing: 14,
              crossAxisAlignment: WrapCrossAlignment.center,
              children: [
                SizedBox(
                  width: 320,
                  child: TextField(
                    controller: search,
                    onChanged: (s) => setState(() => query = s.trim()),
                    decoration: const InputDecoration(
                      prefixIcon: Icon(LucideIcons.search, size: 18),
                      hintText: 'Search activities',
                      isDense: true,
                    ),
                  ),
                ),
                Wrap(
                  spacing: 6,
                  runSpacing: 6,
                  children: [
                    for (final entry in {'': 'All', ...statuses}.entries)
                      ChoiceChip(
                        label: Text(entry.value),
                        selected: status == entry.key && !pendingExpenses,
                        showCheckmark: false,
                        selectedColor: pale,
                        backgroundColor: white,
                        onSelected: (_) => setState(() {
                          status = entry.key;
                          pendingExpenses = false;
                        }),
                      ),
                    if (pendingExpenses)
                      InputChip(
                        label: const Text('Pending expenses'),
                        onDeleted: () =>
                            setState(() => pendingExpenses = false),
                      ),
                  ],
                ),
              ],
            ),
            gap(18),
            Activities(
              filtered,
              onOpen: detail,
              financial: flags['canViewFinancials'],
            ),
          ],
        );
    }
  }

  @override
  Widget build(BuildContext context) {
    final width = MediaQuery.sizeOf(context).width;
    final mobile = width < 1090, narrow = width < 640;
    return Scaffold(
      body: SafeArea(
        child: Column(
          children: [
            header(mobile),
            Expanded(
              child: RefreshIndicator(
                onRefresh: refresh,
                child: SingleChildScrollView(
                  physics: const AlwaysScrollableScrollPhysics(),
                  controller: scroll,
                  child: frame(
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        gap(narrow ? 22 : 34),
                        title(narrow),
                        gap(narrow ? 18 : 26),
                        body(),
                        gap(40),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
      bottomNavigationBar: mobile
          ? NavigationBar(
              selectedIndex: tabs.indexOf(tab),
              onDestinationSelected: (i) => navigate(tabs[i]),
              height: 70,
              backgroundColor: white,
              indicatorColor: pale,
              elevation: 1,
              destinations: [
                for (final t in tabs)
                  NavigationDestination(
                    icon: Icon(t.icon, size: 20),
                    selectedIcon: Icon(t.icon, color: teal, size: 20),
                    label: t.name,
                  ),
              ],
            )
          : null,
    );
  }
}

import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:tally_budget/api.dart';
import 'package:tally_budget/overview.dart';
import 'package:tally_budget/ui.dart';

Activity activity({String code = 'PHP', bool member = false}) => Activity({
  'id': '1',
  'name': 'Youth Camp',
  'description': '',
  'category': 'Young Men',
  'startDate': '2026-12-10',
  'status': 'approved',
  if (!member) ...{
    'currency': code,
    'budgetCents': 120000,
    'spentCents': 10050,
    'pendingCents': 7500,
  },
});

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(() async {
    final loader = FontLoader('Inter')
      ..addFont(rootBundle.load('assets/Inter.ttf'));
    await loader.load();
  });
  test('totals keep currencies separate and exclude unverified receipts from spending', () {
    final total = Totals.forCurrency([
      activity(),
      activity(code: 'USD'),
    ], 'PHP');
    expect(total.remaining, 109950);
    expect(total.pending, 7500);
    expect(money(total.remaining, 'PHP'), '₱1,099.50');
    expect(Totals.forCurrency([], 'PHP').fraction, 0);
  });

  for (final size in [320, 390, 600, 820, 960, 1280]) {
    testWidgets('overview layout and status filter at $size px', (
      tester,
    ) async {
      tester.view.physicalSize = Size(size.toDouble(), 1200);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      String? filter;
      final list = [activity()];
      await tester.pumpWidget(
        MaterialApp(
          theme: theme(),
          home: Scaffold(
            body: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                children: [
                  Summary(
                    activities: list,
                    wardCurrency: 'PHP',
                    financial: true,
                    onStatus: (s) => filter = s,
                  ),
                  Activities(
                    list,
                    onOpen: (_) {},
                    financial: true,
                    onAll: () {},
                  ),
                ],
              ),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
      expect(find.text('₱1,099.50'), findsOneWidget);
      await tester.tap(find.text('Approved').first);
      expect(filter, 'approved');
    });
  }

  testWidgets('member overview only shows non-financial activity data', (
    tester,
  ) async {
    final list = [activity(member: true)];
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: Column(
            children: [
              Summary(
                activities: list,
                wardCurrency: 'PHP',
                financial: false,
                onStatus: (_) {},
              ),
              Activities(list, onOpen: (_) {}, financial: false),
            ],
          ),
        ),
      ),
    );
    expect(find.text('Youth Camp'), findsOneWidget);
    for (final text in ['Remaining budget', 'Budget', 'Spent']) {
      expect(find.text(text), findsNothing);
    }
  });
}

import 'package:flutter_test/flutter_test.dart';
import 'package:tally_budget/models/models.dart';
import 'package:tally_budget/utils/activity.dart';

void main() {
  test('summarizeActivity computes spent and pending', () {
    final a = Activity(id: 'a1', name: 'A', description: '', category: ActivityCategory.wardActivity, currency: 'USD', budgetCents: 10000, startDate: '2026-01-01', createdBy: 'u', status: ActivityStatus.approved, createdAt: '');
    final e1 = Expense(id: 'e1', activityId: 'a1', title: 'T1', amountCents: 2500, category: ExpenseCategory.supplies, date: '2026-01-02', note: '', receipt: Receipt(id: 'r', fileName: 'f', mimeType: 'image/png', size: 1, uploadedAt: ''), createdBy: 'u', status: ExpenseStatus.verified, reviewNote: '', createdAt: '');
    final e2 = Expense(id: 'e2', activityId: 'a1', title: 'T2', amountCents: 1000, category: ExpenseCategory.supplies, date: '2026-01-03', note: '', receipt: Receipt(id: 'r2', fileName: 'f', mimeType: 'image/png', size: 1, uploadedAt: ''), createdBy: 'u', status: ExpenseStatus.submitted, reviewNote: '', createdAt: '');
    final s = summarizeActivity(a, [e1, e2]);
    expect(s.spentCents, 2500);
    expect(s.pendingCents, 1000);
    expect(s.remainingCents, 7500);
    expect(s.expenseCount, 2);
  });
}

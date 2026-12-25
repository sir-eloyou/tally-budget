import '../models/models.dart';

class ActivitySummary {
  final Activity activity;
  final int spentCents;
  final int pendingCents;
  final int remainingCents;
  final double percentUsed;
  final int expenseCount;
  ActivitySummary({
    required this.activity,
    required this.spentCents,
    required this.pendingCents,
    required this.remainingCents,
    required this.percentUsed,
    required this.expenseCount,
  });
}

ActivitySummary summarizeActivity(Activity activity, List<Expense> expenses) {
  final ae = expenses.where((e) => e.activityId == activity.id).toList();
  final spent = ae.where((e) => e.status == ExpenseStatus.verified || e.status == ExpenseStatus.reimbursed).fold<int>(0, (t, e) => t + e.amountCents);
  final pending = ae.where((e) => e.status == ExpenseStatus.submitted).fold<int>(0, (t, e) => t + e.amountCents);
  return ActivitySummary(
    activity: activity,
    spentCents: spent,
    pendingCents: pending,
    remainingCents: activity.budgetCents - spent,
    percentUsed: activity.budgetCents > 0 ? (spent / activity.budgetCents) * 100 : 0,
    expenseCount: ae.length,
  );
}

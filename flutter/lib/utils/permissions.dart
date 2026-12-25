import '../models/models.dart';

bool isLeadership(PublicUser u) => u.role == Role.bishopric || u.role == Role.clerk;
bool canViewFinancials(PublicUser u) => isLeadership(u) || u.role == Role.leader;
bool canManageTeam(PublicUser u) => isLeadership(u);
bool canSetAllocations(PublicUser u) => u.role == Role.bishopric;
bool canApproveActivity(PublicUser u) => u.role == Role.bishopric;
bool canCloseActivity(PublicUser u) => u.role == Role.clerk;
bool canReviewExpenses(PublicUser u) => u.role == Role.clerk;

bool canCreateActivityFor(PublicUser u, ActivityCategory category) {
  if (isLeadership(u)) return true;
  if (u.role == Role.leader) {
    return u.organization != null && orgLabel(u.organization!) == activityCatLabel(category);
  }
  return false;
}

bool canViewActivity(PublicUser u, Activity a) {
  if (u.role == Role.member || isLeadership(u)) return true;
  return u.role == Role.leader && u.organization != null && orgLabel(u.organization!) == activityCatLabel(a.category);
}

bool canViewActivityFinancials(PublicUser u, Activity a) {
  if (isLeadership(u)) return true;
  return u.role == Role.leader && u.organization != null && orgLabel(u.organization!) == activityCatLabel(a.category);
}

bool canLogExpense(PublicUser u, Activity a) {
  if (!canViewActivityFinancials(u, a)) return false;
  return a.status == ActivityStatus.approved;
}

bool canDeleteActivity(PublicUser u, Activity a, int expenseCount) {
  if (isLeadership(u)) return true;
  return u.role == Role.leader &&
      u.organization != null &&
      orgLabel(u.organization!) == activityCatLabel(a.category) &&
      a.status == ActivityStatus.planned &&
      expenseCount == 0;
}

bool canDeleteExpense(PublicUser u, Activity a, Expense e) {
  if (!canViewActivityFinancials(u, a)) return false;
  if (isLeadership(u)) return true;
  if (a.status == ActivityStatus.closed) return false;
  return e.status == ExpenseStatus.submitted || e.status == ExpenseStatus.rejected;
}

bool canReviewExpense(PublicUser u, Activity a) {
  return canReviewExpenses(u) && a.status != ActivityStatus.closed;
}

import 'package:flutter_test/flutter_test.dart';
import 'package:tally_budget/models/models.dart';
import 'package:tally_budget/utils/permissions.dart';

void main() {
  test('bishopric is leadership', () {
    final u = PublicUser(id: '1', wardId: 'w', name: 'B', email: 'b@x.com', role: Role.bishopric, active: true, createdAt: '');
    expect(isLeadership(u), true);
    expect(canViewFinancials(u), true);
    expect(canManageTeam(u), true);
    expect(canSetAllocations(u), true);
  });
  test('member cannot view financials', () {
    final u = PublicUser(id: '2', wardId: 'w', name: 'M', email: 'm@x.com', role: Role.member, active: true, createdAt: '');
    expect(canViewFinancials(u), false);
    expect(canManageTeam(u), false);
  });
  test('leader can view own org activity', () {
    final u = PublicUser(id: '3', wardId: 'w', name: 'L', email: 'l@x.com', role: Role.leader, organization: Organization.reliefSociety, active: true, createdAt: '');
    final a = Activity(id: 'a', name: 'A', description: '', category: ActivityCategory.reliefSociety, currency: 'USD', budgetCents: 100, startDate: '2026-01-01', createdBy: 'x', status: ActivityStatus.approved, createdAt: '');
    expect(canViewActivity(u, a), true);
    expect(canViewActivityFinancials(u, a), true);
    expect(canCreateActivityFor(u, ActivityCategory.reliefSociety), true);
    expect(canCreateActivityFor(u, ActivityCategory.youngMen), false);
  });
}

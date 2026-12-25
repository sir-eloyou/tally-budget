
enum Role { bishopric, clerk, leader, member }
enum Organization {
  reliefSociety,
  eldersQuorum,
  youngWomen,
  youngMen,
  primary,
  sundaySchool,
}
enum ActivityCategory {
  wardActivity,
  reliefSociety,
  eldersQuorum,
  youngWomen,
  youngMen,
  primary,
  sundaySchool,
  serviceProject,
  other,
}
enum ExpenseCategory {
  refreshments,
  supplies,
  facility,
  transportation,
  program,
  other,
}
enum ActivityStatus { planned, approved, closed }
enum ExpenseStatus { submitted, verified, rejected, reimbursed }

String roleLabel(Role r) => switch (r) {
      Role.bishopric => 'Bishopric',
      Role.clerk => 'Ward clerk',
      Role.leader => 'Organization leader',
      Role.member => 'Member',
    };

String orgLabel(Organization? o) => switch (o) {
      Organization.reliefSociety => 'Relief Society',
      Organization.eldersQuorum => 'Elders Quorum',
      Organization.youngWomen => 'Young Women',
      Organization.youngMen => 'Young Men',
      Organization.primary => 'Primary',
      Organization.sundaySchool => 'Sunday School',
      null => '',
    };

// Map between display strings and enums
Organization? orgFromString(String? s) {
  if (s == null) return null;
  for (final o in Organization.values) {
    if (orgLabel(o) == s) return o;
  }
  return null;
}

ActivityCategory? activityCatFromString(String? s) {
  if (s == null) return null;
  // display label == string value in web
  for (final c in ActivityCategory.values) {
    if (activityCatLabel(c) == s) return c;
  }
  return null;
}

String activityCatLabel(ActivityCategory c) => switch (c) {
      ActivityCategory.wardActivity => 'Ward Activity',
      ActivityCategory.reliefSociety => 'Relief Society',
      ActivityCategory.eldersQuorum => 'Elders Quorum',
      ActivityCategory.youngWomen => 'Young Women',
      ActivityCategory.youngMen => 'Young Men',
      ActivityCategory.primary => 'Primary',
      ActivityCategory.sundaySchool => 'Sunday School',
      ActivityCategory.serviceProject => 'Service Project',
      ActivityCategory.other => 'Other',
    };

ExpenseCategory? expenseCatFromString(String? s) {
  if (s == null) return null;
  for (final c in ExpenseCategory.values) {
    if (expenseCatLabel(c) == s) return c;
  }
  return null;
}

String expenseCatLabel(ExpenseCategory c) => switch (c) {
      ExpenseCategory.refreshments => 'Refreshments',
      ExpenseCategory.supplies => 'Supplies',
      ExpenseCategory.facility => 'Facility',
      ExpenseCategory.transportation => 'Transportation',
      ExpenseCategory.program => 'Program',
      ExpenseCategory.other => 'Other',
    };

Role roleFromString(String s) => switch (s) {
      'bishopric' => Role.bishopric,
      'clerk' => Role.clerk,
      'leader' => Role.leader,
      _ => Role.member,
    };

String roleToString(Role r) => r.name;

ActivityStatus activityStatusFromString(String s) => switch (s) {
      'approved' => ActivityStatus.approved,
      'closed' => ActivityStatus.closed,
      _ => ActivityStatus.planned,
    };

String activityStatusToString(ActivityStatus s) => switch (s) {
      ActivityStatus.planned => 'planned',
      ActivityStatus.approved => 'approved',
      ActivityStatus.closed => 'closed',
    };

ExpenseStatus expenseStatusFromString(String s) => switch (s) {
      'verified' => ExpenseStatus.verified,
      'rejected' => ExpenseStatus.rejected,
      'reimbursed' => ExpenseStatus.reimbursed,
      _ => ExpenseStatus.submitted,
    };

String expenseStatusToString(ExpenseStatus s) => switch (s) {
      ExpenseStatus.submitted => 'submitted',
      ExpenseStatus.verified => 'verified',
      ExpenseStatus.rejected => 'rejected',
      ExpenseStatus.reimbursed => 'reimbursed',
    };

class Ward {
  final String id;
  final String name;
  final String currency;
  final String createdAt;
  Ward({required this.id, required this.name, required this.currency, required this.createdAt});
  factory Ward.fromJson(Map<String, dynamic> j) => Ward(
        id: j['id'] as String,
        name: j['name'] as String,
        currency: (j['currency'] ?? 'USD') as String,
        createdAt: (j['created_at'] ?? j['createdAt'] ?? '') as String,
      );
}

class PublicUser {
  final String id;
  final String wardId;
  final String name;
  final String email;
  final Role role;
  final Organization? organization;
  final bool active;
  final String createdAt;
  PublicUser({
    required this.id,
    required this.wardId,
    required this.name,
    required this.email,
    required this.role,
    this.organization,
    required this.active,
    required this.createdAt,
  });
  factory PublicUser.fromJson(Map<String, dynamic> j) => PublicUser(
        id: j['id'] as String,
        wardId: (j['wardId'] ?? j['ward_id'] ?? '') as String,
        name: j['name'] as String,
        email: j['email'] as String,
        role: roleFromString(j['role'] as String),
        organization: orgFromString(j['organization'] as String?),
        active: (j['active'] ?? true) as bool,
        createdAt: (j['createdAt'] ?? j['created_at'] ?? '') as String,
      );
}

class Activity {
  final String id;
  final String name;
  final String description;
  final ActivityCategory category;
  final String currency;
  final int budgetCents;
  final String startDate;
  final String? endDate;
  final String createdBy;
  final ActivityStatus status;
  final String createdAt;
  // summary fields (optional)
  final int? spentCents;
  final int? pendingCents;
  final int? remainingCents;
  final double? percentUsed;
  final int? expenseCount;
  final int? receiptCount;
  Activity({
    required this.id,
    required this.name,
    required this.description,
    required this.category,
    required this.currency,
    required this.budgetCents,
    required this.startDate,
    this.endDate,
    required this.createdBy,
    required this.status,
    required this.createdAt,
    this.spentCents,
    this.pendingCents,
    this.remainingCents,
    this.percentUsed,
    this.expenseCount,
    this.receiptCount,
  });
  factory Activity.fromJson(Map<String, dynamic> j) => Activity(
        id: j['id'] as String,
        name: j['name'] as String,
        description: (j['description'] ?? '') as String,
        category: activityCatFromString(j['category'] as String?) ?? ActivityCategory.other,
        currency: (j['currency'] ?? 'USD') as String,
        budgetCents: _int(j['budgetCents'] ?? j['budget_cents']),
        startDate: (j['startDate'] ?? j['start_date'] ?? '') as String,
        endDate: (j['endDate'] ?? j['end_date']) as String?,
        createdBy: (j['createdBy'] ?? j['created_by'] ?? '') as String,
        status: activityStatusFromString((j['status'] ?? 'planned') as String),
        createdAt: (j['createdAt'] ?? j['created_at'] ?? '') as String,
        spentCents: j['spentCents'] != null ? _int(j['spentCents']) : null,
        pendingCents: j['pendingCents'] != null ? _int(j['pendingCents']) : null,
        remainingCents: j['remainingCents'] != null ? _int(j['remainingCents']) : null,
        percentUsed: j['percentUsed'] != null ? (j['percentUsed'] as num).toDouble() : null,
        expenseCount: j['expenseCount'] != null ? _int(j['expenseCount']) : null,
        receiptCount: j['receiptCount'] != null ? _int(j['receiptCount']) : null,
      );
  static int _int(dynamic v) => (v is num) ? v.toInt() : int.tryParse('$v') ?? 0;
}

class Receipt {
  final String id;
  final String fileName;
  final String mimeType;
  final int size;
  final String uploadedAt;
  Receipt({required this.id, required this.fileName, required this.mimeType, required this.size, required this.uploadedAt});
  factory Receipt.fromJson(Map<String, dynamic> j) => Receipt(
        id: j['id'] as String,
        fileName: (j['fileName'] ?? j['file_name'] ?? '') as String,
        mimeType: (j['mimeType'] ?? j['mime_type'] ?? 'application/pdf') as String,
        size: (j['size'] is num) ? (j['size'] as num).toInt() : int.tryParse('${j['size']}') ?? 0,
        uploadedAt: (j['uploadedAt'] ?? j['uploaded_at'] ?? '') as String,
      );
}

class Expense {
  final String id;
  final String activityId;
  final String title;
  final int amountCents;
  final ExpenseCategory category;
  final String date;
  final String note;
  final Receipt receipt;
  final String createdBy;
  final ExpenseStatus status;
  final String? reviewedBy;
  final String? reviewedAt;
  final String reviewNote;
  final String createdAt;
  Expense({
    required this.id,
    required this.activityId,
    required this.title,
    required this.amountCents,
    required this.category,
    required this.date,
    required this.note,
    required this.receipt,
    required this.createdBy,
    required this.status,
    this.reviewedBy,
    this.reviewedAt,
    required this.reviewNote,
    required this.createdAt,
  });
  factory Expense.fromJson(Map<String, dynamic> j) => Expense(
        id: j['id'] as String,
        activityId: (j['activityId'] ?? j['activity_id'] ?? '') as String,
        title: j['title'] as String,
        amountCents: (j['amountCents'] ?? j['amount_cents'] is num) ? ((j['amountCents'] ?? j['amount_cents']) as num).toInt() : int.tryParse('${j['amountCents'] ?? j['amount_cents']}') ?? 0,
        category: expenseCatFromString(j['category'] as String?) ?? ExpenseCategory.other,
        date: j['date'] as String,
        note: (j['note'] ?? '') as String,
        receipt: Receipt.fromJson((j['receipt'] as Map<String, dynamic>)),
        createdBy: (j['createdBy'] ?? j['created_by'] ?? '') as String,
        status: expenseStatusFromString((j['status'] ?? 'submitted') as String),
        reviewedBy: (j['reviewedBy'] ?? j['reviewed_by']) as String?,
        reviewedAt: (j['reviewedAt'] ?? j['reviewed_at']) as String?,
        reviewNote: (j['reviewNote'] ?? j['review_note'] ?? '') as String,
        createdAt: (j['createdAt'] ?? j['created_at'] ?? '') as String,
      );
}

class OrgBudgetSummary {
  final String organization;
  final int year;
  final int? allocatedCents;
  final String currency;
  final int budgetedCents;
  final int spentCents;
  final int pendingCents;
  final int? remainingToPlanCents;
  final int activityCount;
  OrgBudgetSummary({
    required this.organization,
    required this.year,
    this.allocatedCents,
    required this.currency,
    required this.budgetedCents,
    required this.spentCents,
    required this.pendingCents,
    this.remainingToPlanCents,
    required this.activityCount,
  });
  factory OrgBudgetSummary.fromJson(Map<String, dynamic> j) => OrgBudgetSummary(
        organization: j['organization'] as String,
        year: (j['year'] is num) ? (j['year'] as num).toInt() : int.tryParse('${j['year']}') ?? 0,
        allocatedCents: j['allocatedCents'] == null ? null : (j['allocatedCents'] is num ? (j['allocatedCents'] as num).toInt() : int.tryParse('${j['allocatedCents']}')),
        currency: (j['currency'] ?? 'USD') as String,
        budgetedCents: (j['budgetedCents'] is num) ? (j['budgetedCents'] as num).toInt() : int.tryParse('${j['budgetedCents']}') ?? 0,
        spentCents: (j['spentCents'] is num) ? (j['spentCents'] as num).toInt() : int.tryParse('${j['spentCents']}') ?? 0,
        pendingCents: (j['pendingCents'] is num) ? (j['pendingCents'] as num).toInt() : int.tryParse('${j['pendingCents']}') ?? 0,
        remainingToPlanCents: j['remainingToPlanCents'] == null ? null : (j['remainingToPlanCents'] is num ? (j['remainingToPlanCents'] as num).toInt() : int.tryParse('${j['remainingToPlanCents']}')),
        activityCount: (j['activityCount'] is num) ? (j['activityCount'] as num).toInt() : int.tryParse('${j['activityCount']}') ?? 0,
      );
}

class AuditEntry {
  final String id;
  final String at;
  final String actorId;
  final String actorName;
  final String actorRole;
  final String action;
  final String entityType;
  final String entityId;
  final String summary;
  AuditEntry({
    required this.id,
    required this.at,
    required this.actorId,
    required this.actorName,
    required this.actorRole,
    required this.action,
    required this.entityType,
    required this.entityId,
    required this.summary,
  });
  factory AuditEntry.fromJson(Map<String, dynamic> j) => AuditEntry(
        id: j['id'] as String,
        at: j['at'] as String,
        actorId: (j['actorId'] ?? j['actor_id'] ?? '') as String,
        actorName: (j['actorName'] ?? j['actor_name'] ?? '') as String,
        actorRole: (j['actorRole'] ?? j['actor_role'] ?? '') as String,
        action: j['action'] as String,
        entityType: (j['entityType'] ?? j['entity_type'] ?? '') as String,
        entityId: (j['entityId'] ?? j['entity_id'] ?? '') as String,
        summary: j['summary'] as String,
      );
}

class Invite {
  final String id;
  final String email;
  final Role role;
  final Organization? organization;
  final String createdAt;
  final String expiresAt;
  Invite({required this.id, required this.email, required this.role, this.organization, required this.createdAt, required this.expiresAt});
  factory Invite.fromJson(Map<String, dynamic> j) => Invite(
        id: j['id'] as String,
        email: j['email'] as String,
        role: roleFromString(j['role'] as String),
        organization: orgFromString(j['organization'] as String?),
        createdAt: (j['createdAt'] ?? j['created_at'] ?? '') as String,
        expiresAt: (j['expiresAt'] ?? j['expires_at'] ?? '') as String,
      );
}

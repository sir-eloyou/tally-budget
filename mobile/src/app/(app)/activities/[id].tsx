import { useCallback, useMemo, useState } from "react";
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useAuth } from "@/ctx";
import {
  ApiError,
  deleteActivity,
  deleteExpense,
  fetchActivity,
  reviewExpense,
  updateActivity,
  type ActivityDetailResponse,
  type Expense,
} from "@/lib/api";
import { useApiQuery } from "@/lib/useApiQuery";
import {
  formatCurrency,
  formatDateRange,
  formatDateTime,
  formatPercent,
} from "@/lib/format";
import {
  EXPENSE_CATEGORIES,
  type ExpenseCategory,
  type ExpenseStatus,
  type Role,
} from "@/lib/types";
import { colors, fonts } from "@/theme";
import { ActivityCategoryPill, ActivityStatusPill } from "@/components/pills";
import { ExpenseCard } from "@/components/ExpenseCard";
import { ExpenseFormSheet } from "@/components/ExpenseFormSheet";
import { ReceiptModal } from "@/components/ReceiptModal";
import { expenseIcon } from "@/components/icons";
import {
  Banner,
  Button,
  Card,
  ConfirmModal,
  EmptyState,
  ErrorState,
  IconButton,
  LoadingState,
  ModalSheet,
  ProgressBar,
  SectionHeading,
  TextField,
} from "@/components/ui";

type ConfirmAction = "approve" | "close" | "delete" | null;

function canDeleteExpenseFor(
  role: Role,
  activityStatus: string,
  expenseStatus: ExpenseStatus,
): boolean {
  if (role === "bishopric" || role === "clerk") return true;
  if (role !== "leader") return false;
  if (activityStatus === "closed") return false;
  return expenseStatus === "submitted" || expenseStatus === "rejected";
}

export default function ActivityDetailScreen() {
  const { session } = useAuth();
  const params = useLocalSearchParams<{ id: string | string[] }>();
  const activityId = Array.isArray(params.id) ? params.id[0] : params.id;
  const token = session?.token ?? "";
  const user = session?.user;

  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [expenseFormOpen, setExpenseFormOpen] = useState(false);
  const [receiptExpense, setReceiptExpense] = useState<Expense | null>(null);
  const [busyExpenseId, setBusyExpenseId] = useState<string | null>(null);
  const [rejectExpense, setRejectExpense] = useState<Expense | null>(null);
  const [rejectNote, setRejectNote] = useState("");
  const [rejectError, setRejectError] = useState<string | null>(null);
  const [rejectBusy, setRejectBusy] = useState(false);
  const [deleteExpenseTarget, setDeleteExpenseTarget] = useState<Expense | null>(
    null,
  );
  const [deleteExpenseBusy, setDeleteExpenseBusy] = useState(false);

  const load = useCallback(
    (signal: AbortSignal) => fetchActivity(token, activityId, signal),
    [token, activityId],
  );
  const { data, loading, refreshing, error, refresh, reload } =
    useApiQuery<ActivityDetailResponse>(token && activityId ? load : null);

  const financialView = data && !data.financialsHidden ? data : null;
  const memberView = data && data.financialsHidden ? data : null;

  const breakdown = useMemo(() => {
    if (!financialView) return [];
    const spent = financialView.activity.expenses.filter(
      (expense) =>
        expense.status === "verified" || expense.status === "reimbursed",
    );
    return EXPENSE_CATEGORIES.map((category: ExpenseCategory) => ({
      category,
      cents: spent
        .filter((expense) => expense.category === category)
        .reduce((total, expense) => total + expense.amountCents, 0),
    }))
      .filter((item) => item.cents > 0)
      .sort((a, b) => b.cents - a.cents);
  }, [financialView]);

  async function runActivityAction(action: "approve" | "close") {
    if (confirmBusy || !token) return;
    setConfirmBusy(true);
    setActionError(null);
    setNotice(null);
    try {
      await updateActivity(token, activityId, action);
      setNotice(
        action === "approve"
          ? "Budget approved. Expenses can now be logged against this activity."
          : "Activity closed. No more expenses can be logged.",
      );
      setConfirmAction(null);
      reload();
    } catch (caught) {
      setActionError(
        caught instanceof ApiError
          ? caught.message
          : "Could not update the activity. Please try again.",
      );
      setConfirmAction(null);
    } finally {
      setConfirmBusy(false);
    }
  }

  async function runDeleteActivity() {
    if (confirmBusy || !token) return;
    setConfirmBusy(true);
    setActionError(null);
    try {
      await deleteActivity(token, activityId);
      setConfirmAction(null);
      router.back();
    } catch (caught) {
      setActionError(
        caught instanceof ApiError
          ? caught.message
          : "Could not delete the activity. Please try again.",
      );
      setConfirmAction(null);
    } finally {
      setConfirmBusy(false);
    }
  }

  async function handleReview(
    expense: Expense,
    action: "verify" | "reimburse",
  ) {
    if (busyExpenseId || !token) return;
    setBusyExpenseId(expense.id);
    setActionError(null);
    setNotice(null);
    try {
      await reviewExpense(token, expense.id, action);
      setNotice(
        action === "verify"
          ? "Expense verified. It now counts toward the activity total."
          : "Expense marked reimbursed.",
      );
      reload();
    } catch (caught) {
      setActionError(
        caught instanceof ApiError
          ? caught.message
          : "Could not update the expense. Please try again.",
      );
    } finally {
      setBusyExpenseId(null);
    }
  }

  async function confirmReject() {
    if (!rejectExpense || rejectBusy || !token) return;
    if (rejectNote.trim().length < 2) {
      setRejectError(
        "Add a short note explaining why the expense was rejected.",
      );
      return;
    }
    setRejectBusy(true);
    setRejectError(null);
    try {
      await reviewExpense(
        token,
        rejectExpense.id,
        "reject",
        rejectNote.trim(),
      );
      setRejectExpense(null);
      setRejectNote("");
      setNotice("Expense rejected and returned with your note.");
      reload();
    } catch (caught) {
      setRejectError(
        caught instanceof ApiError
          ? caught.message
          : "Could not reject the expense. Please try again.",
      );
    } finally {
      setRejectBusy(false);
    }
  }

  async function confirmDeleteExpense() {
    if (!deleteExpenseTarget || deleteExpenseBusy || !token) return;
    setDeleteExpenseBusy(true);
    setActionError(null);
    try {
      await deleteExpense(token, deleteExpenseTarget.id);
      setDeleteExpenseTarget(null);
      setNotice("Expense and its receipt were removed.");
      reload();
    } catch (caught) {
      setActionError(
        caught instanceof ApiError
          ? caught.message
          : "Could not delete the expense. Please try again.",
      );
      setDeleteExpenseTarget(null);
    } finally {
      setDeleteExpenseBusy(false);
    }
  }

  if (!session) return null;

  const item = data?.activity;
  const isMemberView = Boolean(memberView);

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            tintColor={colors.forest}
            colors={[colors.forest]}
          />
        }
      >
        <View style={styles.topBar}>
          <IconButton
            icon="arrow-back"
            label="Back"
            onPress={() => router.back()}
          />
          <View style={styles.topBarText}>
            <Text style={styles.topEyebrow}>Activity</Text>
            <Text style={styles.topTitle} numberOfLines={1}>
              {item?.name ?? "Details"}
            </Text>
          </View>
        </View>

        {loading && !data ? (
          <LoadingState label="Loading activity…" />
        ) : error && !data ? (
          <ErrorState message={error} onRetry={reload} />
        ) : !data || !item ? (
          <EmptyState
            icon="alert-circle-outline"
            title="Activity not found"
            body="This activity may have been deleted or belongs to another ward."
            action={
              <Button
                label="Back to activities"
                variant="secondary"
                onPress={() => router.back()}
              />
            }
          />
        ) : (
          <>
            {actionError ? <Banner tone="error" text={actionError} /> : null}
            {notice ? <Banner tone="success" text={notice} /> : null}
            {error ? <Banner tone="error" text={error} /> : null}

            <View style={styles.hero}>
              <View style={styles.pills}>
                <ActivityCategoryPill category={item.category} />
                <ActivityStatusPill status={item.status} />
              </View>
              <Text style={styles.title}>{item.name}</Text>
              {item.description ? (
                <Text style={styles.description}>{item.description}</Text>
              ) : null}
              <View style={styles.dates}>
                <Ionicons
                  name="calendar-outline"
                  size={15}
                  color={colors.inkFaint}
                />
                <Text style={styles.datesText}>
                  {formatDateRange(item.startDate, item.endDate)}
                </Text>
              </View>
            </View>

            {isMemberView ? (
              <Card style={styles.memberNote}>
                <View style={styles.memberIcon}>
                  <Ionicons
                    name="receipt-outline"
                    size={20}
                    color={colors.forest}
                  />
                </View>
                <View style={styles.memberCopy}>
                  <Text style={styles.memberTitle}>Activity details</Text>
                  <Text style={styles.memberText}>
                    This activity is being planned by the {item.category} of the
                    ward. Budgets, expenses, and receipts are private to ward
                    leadership.
                  </Text>
                </View>
              </Card>
            ) : null}

            {financialView ? (
              <>
                {financialView.activity.status === "planned" ? (
                  <Banner
                    tone="warning"
                    text="This activity is awaiting bishopric approval. Expenses can be logged once the budget is approved."
                  />
                ) : null}
                {financialView.activity.status === "closed" ? (
                  <Banner
                    tone="info"
                    text="This activity is closed. Its budget and receipts are kept for ward records, but no more expenses can be logged."
                  />
                ) : null}

                <View style={styles.statsRow}>
                  <CompactStat
                    tone="forest"
                    label="Budget"
                    value={formatCurrency(
                      financialView.activity.budgetCents,
                      financialView.activity.currency,
                    )}
                  />
                  <CompactStat
                    tone="clay"
                    label="Spent"
                    value={formatCurrency(
                      financialView.activity.spentCents,
                      financialView.activity.currency,
                    )}
                  />
                  <CompactStat
                    tone={
                      financialView.activity.remainingCents < 0 ? "clay" : "lime"
                    }
                    label={
                      financialView.activity.remainingCents < 0
                        ? "Over budget"
                        : "Left"
                    }
                    value={formatCurrency(
                      Math.abs(financialView.activity.remainingCents),
                      financialView.activity.currency,
                    )}
                  />
                </View>

                <Card style={styles.progressCard}>
                  <View style={styles.progressHeader}>
                    <Text style={styles.progressTitle}>
                      {financialView.activity.remainingCents < 0
                        ? "Over budget"
                        : "Budget used"}
                    </Text>
                    <Text style={styles.progressPercent}>
                      {formatPercent(financialView.activity.percentUsed)}
                    </Text>
                  </View>
                  <ProgressBar
                    percent={financialView.activity.percentUsed}
                    over={financialView.activity.remainingCents < 0}
                    large
                  />
                  <View style={styles.progressLegend}>
                    <Text style={styles.legendText}>
                      Spent{" "}
                      <Text style={styles.legendStrong}>
                        {formatCurrency(
                          financialView.activity.spentCents,
                          financialView.activity.currency,
                        )}
                      </Text>
                    </Text>
                    {financialView.activity.pendingCents > 0 ? (
                      <Text style={styles.legendText}>
                        Pending{" "}
                        <Text style={styles.legendStrong}>
                          {formatCurrency(
                            financialView.activity.pendingCents,
                            financialView.activity.currency,
                          )}
                        </Text>
                      </Text>
                    ) : null}
                    <Text style={styles.legendText}>
                      {financialView.activity.remainingCents < 0
                        ? `${formatCurrency(
                            -financialView.activity.remainingCents,
                            financialView.activity.currency,
                          )} over budget`
                        : `${formatCurrency(
                            financialView.activity.remainingCents,
                            financialView.activity.currency,
                          )} left to spend`}
                    </Text>
                  </View>
                </Card>

                {financialView.permissions.canApproveActivity ||
                financialView.permissions.canCloseActivity ||
                financialView.permissions.canDeleteActivity ? (
                  <View style={styles.actionsRow}>
                    {financialView.permissions.canApproveActivity ? (
                      <Button
                        label="Approve budget"
                        icon="checkmark-circle-outline"
                        style={styles.actionButton}
                        loading={confirmBusy && confirmAction === "approve"}
                        onPress={() => setConfirmAction("approve")}
                      />
                    ) : null}
                    {financialView.permissions.canCloseActivity ? (
                      <Button
                        label="Close activity"
                        icon="lock-closed-outline"
                        variant="secondary"
                        style={styles.actionButton}
                        onPress={() => setConfirmAction("close")}
                      />
                    ) : null}
                    {financialView.permissions.canDeleteActivity ? (
                      <Button
                        label="Delete"
                        icon="trash-outline"
                        variant="dangerGhost"
                        size="sm"
                        onPress={() => setConfirmAction("delete")}
                      />
                    ) : null}
                  </View>
                ) : null}

                <View>
                  <SectionHeading
                    eyebrow="Receipts & spending"
                    title="Expenses"
                    subtitle={
                      financialView.activity.expenses.length === 0
                        ? "No expenses logged yet."
                        : `${financialView.activity.expenses.length} ${financialView.activity.expenses.length === 1 ? "expense" : "expenses"} · ${financialView.activity.receiptCount} ${financialView.activity.receiptCount === 1 ? "receipt" : "receipts"} on file`
                    }
                  />
                  {financialView.permissions.canLogExpense ? (
                    <Button
                      label="Log an expense"
                      icon="add-circle-outline"
                      onPress={() => setExpenseFormOpen(true)}
                      style={styles.logButton}
                    />
                  ) : null}
                </View>

                {financialView.activity.expenses.length === 0 ? (
                  <EmptyState
                    icon="receipt-outline"
                    title="No expenses logged yet"
                    body={
                      financialView.permissions.canLogExpense
                        ? "Log spending as it happens. Every entry needs a receipt, so the bishopric and ward clerk always have proof."
                        : "Once the activity's leaders log expenses with receipts, they will appear here for the ward clerk to verify."
                    }
                  />
                ) : (
                  <View style={styles.expenseList}>
                    {financialView.activity.expenses.map((expense) => (
                      <ExpenseCard
                        key={expense.id}
                        expense={expense}
                        currency={financialView.activity.currency}
                        canReview={financialView.permissions.canReviewExpense}
                        canDelete={
                          user
                            ? canDeleteExpenseFor(
                                user.role,
                                financialView.activity.status,
                                expense.status,
                              )
                            : false
                        }
                        busy={busyExpenseId === expense.id}
                        onViewReceipt={() => setReceiptExpense(expense)}
                        onVerify={() => void handleReview(expense, "verify")}
                        onReject={() => {
                          setRejectExpense(expense);
                          setRejectNote("");
                          setRejectError(null);
                        }}
                        onReimburse={() =>
                          void handleReview(expense, "reimburse")
                        }
                        onDelete={() => setDeleteExpenseTarget(expense)}
                      />
                    ))}
                  </View>
                )}

                {breakdown.length > 0 ? (
                  <Card style={styles.sideCard}>
                    <Text style={styles.sideTitle}>Spending by category</Text>
                    <Text style={styles.sideSubtitle}>
                      Where the{" "}
                      {formatCurrency(
                        financialView.activity.spentCents,
                        financialView.activity.currency,
                      )}{" "}
                      went.
                    </Text>
                    <View style={styles.breakdownList}>
                      {breakdown.map((item) => {
                        const share =
                          financialView.activity.spentCents > 0
                            ? (item.cents /
                                financialView.activity.spentCents) *
                              100
                            : 0;
                        return (
                          <View key={item.category} style={styles.breakdownItem}>
                            <View style={styles.breakdownRow}>
                              <View style={styles.breakdownLabel}>
                                <Ionicons
                                  name={expenseIcon(item.category)}
                                  size={15}
                                  color={colors.inkSoft}
                                />
                                <Text style={styles.breakdownText}>
                                  {item.category}
                                </Text>
                              </View>
                              <Text style={styles.breakdownValue}>
                                {formatCurrency(
                                  item.cents,
                                  financialView.activity.currency,
                                )}
                              </Text>
                            </View>
                            <View style={styles.breakdownTrack}>
                              <View
                                style={[
                                  styles.breakdownFill,
                                  { width: `${Math.max(share, 2)}%` },
                                ]}
                              />
                            </View>
                          </View>
                        );
                      })}
                    </View>
                  </Card>
                ) : null}

                {financialView.audit.length > 0 ? (
                  <Card style={styles.sideCard}>
                    <Text style={styles.sideTitle}>Recent activity</Text>
                    <View style={styles.auditList}>
                      {financialView.audit.map((entry) => (
                        <View key={entry.id} style={styles.auditItem}>
                          <View style={styles.auditDot} />
                          <View style={styles.auditCopy}>
                            <Text style={styles.auditText}>
                              {entry.summary}
                            </Text>
                            <Text style={styles.auditMeta}>
                              {entry.actorName} · {formatDateTime(entry.at)}
                            </Text>
                          </View>
                        </View>
                      ))}
                    </View>
                  </Card>
                ) : null}
              </>
            ) : null}
          </>
        )}
      </ScrollView>

      {financialView && expenseFormOpen ? (
        <ExpenseFormSheet
          token={token}
          activityId={financialView.activity.id}
          activityName={financialView.activity.name}
          currency={financialView.activity.currency}
          onClose={() => setExpenseFormOpen(false)}
          onSaved={() => {
            setExpenseFormOpen(false);
            setNotice("Expense logged and submitted for the ward clerk to verify.");
            reload();
          }}
        />
      ) : null}

      {receiptExpense ? (
        <ReceiptModal
          expense={receiptExpense}
          token={token}
          onClose={() => setReceiptExpense(null)}
        />
      ) : null}

      <ModalSheet
        visible={rejectExpense !== null}
        title="Reject this expense?"
        subtitle={rejectExpense?.title}
        onClose={() => {
          if (!rejectBusy) setRejectExpense(null);
        }}
        footer={
          <>
            <Button
              label="Cancel"
              variant="ghost"
              style={styles.modalButton}
              disabled={rejectBusy}
              onPress={() => setRejectExpense(null)}
            />
            <Button
              label="Reject expense"
              variant="danger"
              style={styles.modalButton}
              loading={rejectBusy}
              onPress={() => void confirmReject()}
            />
          </>
        }
      >
        <Text style={styles.rejectIntro}>
          Add a short note so the leader knows what to fix. The expense stays
          on the activity record with its receipt.
        </Text>
        <TextField
          label="Reason for rejection"
          value={rejectNote}
          onChangeText={(value) => {
            setRejectNote(value);
            if (rejectError) setRejectError(null);
          }}
          placeholder="e.g. Receipt is missing the total amount"
          multiline
          maxLength={240}
          editable={!rejectBusy}
          error={rejectError}
        />
      </ModalSheet>

      <ConfirmModal
        visible={confirmAction === "approve"}
        title="Approve this budget?"
        message={
          financialView
            ? `Approve ${formatCurrency(
                financialView.activity.budgetCents,
                financialView.activity.currency,
              )} for "${financialView.activity.name}"? Once approved, the activity's leaders and ward clerk can log expenses against it.`
            : ""
        }
        confirmLabel="Approve budget"
        busy={confirmBusy}
        onConfirm={() => void runActivityAction("approve")}
        onClose={() => setConfirmAction(null)}
      />

      <ConfirmModal
        visible={confirmAction === "close"}
        title="Close this activity?"
        message={
          financialView
            ? `Close "${financialView.activity.name}"? No more expenses can be logged after it is closed. Verify or reject any submitted expenses first.`
            : ""
        }
        confirmLabel="Close activity"
        busy={confirmBusy}
        onConfirm={() => void runActivityAction("close")}
        onClose={() => setConfirmAction(null)}
      />

      <ConfirmModal
        visible={confirmAction === "delete"}
        title="Delete this activity?"
        message={
          financialView
            ? `Delete "${financialView.activity.name}"${
                financialView.activity.expenseCount > 0
                  ? ` and its ${financialView.activity.expenseCount} ${financialView.activity.expenseCount === 1 ? "expense" : "expenses"}`
                  : ""
              }? This cannot be undone.`
            : ""
        }
        confirmLabel="Delete activity"
        tone="danger"
        busy={confirmBusy}
        onConfirm={() => void runDeleteActivity()}
        onClose={() => setConfirmAction(null)}
      />

      <ConfirmModal
        visible={deleteExpenseTarget !== null}
        title="Delete this expense?"
        message={
          deleteExpenseTarget
            ? `Delete "${deleteExpenseTarget.title}" (${formatCurrency(
                deleteExpenseTarget.amountCents,
                financialView?.activity.currency ?? "PHP",
              )}) and its receipt? This cannot be undone.`
            : ""
        }
        confirmLabel="Delete expense"
        tone="danger"
        busy={deleteExpenseBusy}
        onConfirm={() => void confirmDeleteExpense()}
        onClose={() => setDeleteExpenseTarget(null)}
      />
    </SafeAreaView>
  );
}

function CompactStat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: "forest" | "clay" | "lime";
}) {
  const palette =
    tone === "forest"
      ? { background: colors.forest, text: "#fffdf6", label: "rgba(243,239,229,0.72)" }
      : tone === "clay"
        ? { background: colors.claySoft, text: colors.clayDeep, label: colors.clayDeep }
        : { background: colors.limeSoft, text: colors.forestDeep, label: colors.limeDeep };
  return (
    <View style={[styles.compactStat, { backgroundColor: palette.background }]}>
      <Text style={[styles.compactLabel, { color: palette.label }]}>
        {label}
      </Text>
      <Text
        style={[styles.compactValue, { color: palette.text }]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 40,
    gap: 14,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  topBarText: {
    flex: 1,
  },
  topEyebrow: {
    color: colors.forestMid,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.4,
    textTransform: "uppercase",
  },
  topTitle: {
    color: colors.forestDeep,
    fontFamily: fonts.serif,
    fontSize: 19,
    fontWeight: "700",
  },
  hero: {
    gap: 7,
  },
  pills: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  title: {
    color: colors.forestDeep,
    fontFamily: fonts.serif,
    fontSize: 31,
    fontWeight: "700",
    letterSpacing: -0.5,
    lineHeight: 35,
  },
  description: {
    color: colors.inkSoft,
    fontSize: 14,
    lineHeight: 21,
  },
  dates: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  datesText: {
    color: colors.inkFaint,
    fontSize: 12.5,
    fontWeight: "600",
  },
  memberNote: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  memberIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: colors.forestSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  memberCopy: {
    flex: 1,
    gap: 3,
  },
  memberTitle: {
    color: colors.forestDeep,
    fontFamily: fonts.serif,
    fontSize: 18,
    fontWeight: "700",
  },
  memberText: {
    color: colors.inkSoft,
    fontSize: 13,
    lineHeight: 19,
  },
  statsRow: {
    flexDirection: "row",
    gap: 8,
  },
  compactStat: {
    flex: 1,
    borderRadius: 16,
    paddingHorizontal: 11,
    paddingVertical: 12,
    gap: 3,
  },
  compactLabel: {
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  compactValue: {
    fontFamily: fonts.serif,
    fontSize: 17,
    fontWeight: "700",
  },
  progressCard: {
    gap: 12,
  },
  progressHeader: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
  },
  progressTitle: {
    color: colors.forestDeep,
    fontFamily: fonts.serif,
    fontSize: 20,
    fontWeight: "700",
  },
  progressPercent: {
    color: colors.forest,
    fontSize: 13,
    fontWeight: "800",
  },
  progressLegend: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  legendText: {
    color: colors.inkSoft,
    fontSize: 12,
    fontWeight: "600",
  },
  legendStrong: {
    color: colors.ink,
    fontWeight: "800",
  },
  actionsRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
  },
  actionButton: {
    flexGrow: 1,
  },
  logButton: {
    marginBottom: 4,
  },
  expenseList: {
    gap: 12,
  },
  sideCard: {
    gap: 10,
  },
  sideTitle: {
    color: colors.forestDeep,
    fontFamily: fonts.serif,
    fontSize: 19,
    fontWeight: "700",
  },
  sideSubtitle: {
    color: colors.inkFaint,
    fontSize: 12,
    fontWeight: "600",
    marginTop: -6,
  },
  breakdownList: {
    gap: 11,
  },
  breakdownItem: {
    gap: 5,
  },
  breakdownRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  breakdownLabel: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  breakdownText: {
    color: colors.ink,
    fontSize: 12.5,
    fontWeight: "600",
  },
  breakdownValue: {
    color: colors.ink,
    fontSize: 12.5,
    fontWeight: "800",
  },
  breakdownTrack: {
    height: 7,
    borderRadius: 999,
    backgroundColor: colors.bgDeep,
    overflow: "hidden",
  },
  breakdownFill: {
    height: "100%",
    borderRadius: 999,
    backgroundColor: colors.forestMid,
  },
  auditList: {
    gap: 12,
  },
  auditItem: {
    flexDirection: "row",
    gap: 9,
    alignItems: "flex-start",
  },
  auditDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.forestMid,
    marginTop: 6,
  },
  auditCopy: {
    flex: 1,
    gap: 2,
  },
  auditText: {
    color: colors.ink,
    fontSize: 12.5,
    lineHeight: 18,
  },
  auditMeta: {
    color: colors.inkFaint,
    fontSize: 10.5,
    fontWeight: "600",
  },
  modalButton: {
    flex: 1,
  },
  rejectIntro: {
    color: colors.inkSoft,
    fontSize: 13,
    lineHeight: 19,
  },
});

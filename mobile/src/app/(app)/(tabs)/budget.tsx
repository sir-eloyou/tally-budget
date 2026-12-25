import { useCallback, useState } from "react";
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "@/ctx";
import {
  ApiError,
  fetchAllocations,
  saveAllocations,
  type AllocationsResponse,
  type OrgBudgetSummary,
} from "@/lib/api";
import { useApiQuery } from "@/lib/useApiQuery";
import {
  formatCurrency,
  formatPercent,
  parseMoneyToCents,
} from "@/lib/format";
import {
  ORGANIZATIONS,
  type Organization,
} from "@/lib/types";
import { colors, fonts } from "@/theme";
import {
  Banner,
  Button,
  Card,
  ErrorState,
  IconButton,
  LoadingState,
  ModalSheet,
  ProgressBar,
  TextField,
} from "@/components/ui";

function currentYear(): number {
  return new Date().getFullYear();
}

export default function BudgetScreen() {
  const { session } = useAuth();
  const token = session?.token ?? "";
  const user = session?.user;
  const [year, setYear] = useState(currentYear());
  const [editOpen, setEditOpen] = useState(false);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(
    (signal: AbortSignal) => fetchAllocations(token, year, signal),
    [token, year],
  );
  const { data, loading, refreshing, error, refresh, reload } =
    useApiQuery<AllocationsResponse>(
      token && session?.capabilities.canViewFinancials ? load : null,
    );

  if (!session) return null;

  if (!session.capabilities.canViewFinancials) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <View style={styles.denied}>
          <Banner
            tone="info"
            title="Budget details are private"
            text="Members can sign in and view ward activities, but budget allocations, expenses, and receipts stay private to ward leadership."
          />
        </View>
      </SafeAreaView>
    );
  }

  const isLeader = user?.role === "leader";
  const isStale = Boolean(data && data.year !== year);

  function openEditor() {
    if (!data) return;
    const nextDraft: Record<string, string> = {};
    for (const organization of ORGANIZATIONS) {
      const row = data.summaries.find(
        (item) => item.organization === organization,
      );
      nextDraft[organization] =
        row && row.allocatedCents !== null
          ? (row.allocatedCents / 100).toFixed(2)
          : "";
    }
    setDraft(nextDraft);
    setFieldErrors({});
    setSaveError(null);
    setEditOpen(true);
  }

  async function handleSave() {
    if (saving) return;
    const nextErrors: Record<string, string> = {};
    for (const organization of ORGANIZATIONS) {
      const value = (draft[organization] ?? "").trim();
      if (value === "") continue;
      const cents = parseMoneyToCents(value);
      if (cents === null || cents <= 0) {
        nextErrors[organization] = "Enter an amount greater than 0, or leave it empty.";
      }
    }
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSaving(true);
    setSaveError(null);
    try {
      await saveAllocations(token, year, draft);
      setEditOpen(false);
      reload();
    } catch (caught) {
      setSaveError(
        caught instanceof ApiError
          ? caught.message
          : "Could not save the allocations. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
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
        <View style={styles.header}>
          <Text style={styles.eyebrow}>
            {session.ward?.name ?? "Your ward"} · budget
          </Text>
          <Text style={styles.title}>Organization budgets</Text>
          <Text style={styles.intro}>
            {isLeader
              ? `This is the ${user?.organization} allocation for ${year}. The bishopric sets it; your activities and expenses count against it.`
              : session.capabilities.canSetAllocations
                ? `Set how much each auxiliary or group may plan for in ${year}. Leaders see their own allocation and can't plan over what's left.`
                : `These are the ${year} allocations set by the bishopric. You can see what each organization has planned, spent, and has left.`}
          </Text>
        </View>

        <Card style={styles.yearCard}>
          <IconButton
            icon="chevron-back"
            label="Previous year"
            onPress={() => setYear((value) => value - 1)}
          />
          <View style={styles.yearCopy}>
            <Text style={styles.yearLabel}>Budget year</Text>
            <Text style={styles.yearValue}>{year}</Text>
          </View>
          <IconButton
            icon="chevron-forward"
            label="Next year"
            onPress={() => setYear((value) => value + 1)}
          />
        </Card>

        {loading && !data ? (
          <LoadingState label="Loading budget allocations…" />
        ) : error && !data ? (
          <ErrorState message={error} onRetry={reload} />
        ) : !data || isStale ? (
          <LoadingState label={`Loading ${year} allocations…`} />
        ) : (
          <>
            {error ? <Banner tone="error" text={error} /> : null}

            {data.canEdit ? (
              <Button
                label="Edit allocations"
                icon="create-outline"
                onPress={openEditor}
              />
            ) : null}

            <View style={styles.list}>
              {data.summaries.map((summary) => (
                <BudgetRow key={summary.organization} summary={summary} />
              ))}
            </View>

            <View style={styles.note}>
              <Ionicons
                name="information-circle-outline"
                size={16}
                color={colors.forest}
              />
              <Text style={styles.noteText}>
                Allocated is what the bishopric set for the year. Planned is the
                sum of activity budgets; spent counts only verified and
                reimbursed expenses.
              </Text>
            </View>
          </>
        )}
      </ScrollView>

      <ModalSheet
        visible={editOpen}
        title={`Set ${year} allocations`}
        subtitle={`Amounts in ${data?.currency ?? session.ward?.currency ?? "PHP"}. Leave a field empty to clear it.`}
        onClose={() => {
          if (!saving) setEditOpen(false);
        }}
        footer={
          <>
            <Button
              label="Cancel"
              variant="ghost"
              style={styles.modalButton}
              disabled={saving}
              onPress={() => setEditOpen(false)}
            />
            <Button
              label="Save allocations"
              icon="save-outline"
              style={styles.modalButton}
              loading={saving}
              onPress={() => void handleSave()}
            />
          </>
        }
      >
        {saveError ? <Banner tone="error" text={saveError} /> : null}
        {ORGANIZATIONS.map((organization: Organization) => (
          <TextField
            key={organization}
            label={organization}
            value={draft[organization] ?? ""}
            onChangeText={(value) => {
              setDraft((previous) => ({ ...previous, [organization]: value }));
              if (fieldErrors[organization]) {
                setFieldErrors((previous) => {
                  const next = { ...previous };
                  delete next[organization];
                  return next;
                });
              }
              if (saveError) setSaveError(null);
            }}
            placeholder="Not set"
            keyboardType="decimal-pad"
            editable={!saving}
            error={fieldErrors[organization]}
          />
        ))}
      </ModalSheet>
    </SafeAreaView>
  );
}

function BudgetRow({ summary }: { summary: OrgBudgetSummary }) {
  const allocated = summary.allocatedCents;
  const hasAllocation = allocated !== null;
  const overSpend = hasAllocation && summary.spentCents > (allocated ?? 0);
  const overPlan =
    summary.remainingToPlanCents !== null && summary.remainingToPlanCents < 0;
  const percent =
    hasAllocation && allocated > 0
      ? (summary.spentCents / allocated) * 100
      : 0;

  return (
    <Card style={styles.orgCard}>
      <View style={styles.orgHeader}>
        <View style={styles.orgCopy}>
          <Text style={styles.orgName}>{summary.organization}</Text>
          <Text style={styles.orgMeta}>
            {summary.activityCount}{" "}
            {summary.activityCount === 1 ? "activity" : "activities"} ·{" "}
            {summary.currency}
          </Text>
        </View>
        <View
          style={[
            styles.allocationBadge,
            hasAllocation
              ? styles.allocationBadgeSet
              : styles.allocationBadgeEmpty,
          ]}
        >
          <Text
            style={[
              styles.allocationBadgeText,
              hasAllocation
                ? styles.allocationBadgeTextSet
                : styles.allocationBadgeTextEmpty,
            ]}
          >
            {hasAllocation
              ? formatCurrency(allocated ?? 0, summary.currency)
              : "Not set"}
          </Text>
        </View>
      </View>

      {hasAllocation ? (
        <>
          <ProgressBar percent={percent} over={overSpend} />
          <View style={styles.legendRow}>
            <Text style={styles.legendText}>
              Spent{" "}
              <Text style={styles.legendStrong}>
                {formatCurrency(summary.spentCents, summary.currency)}
              </Text>
            </Text>
            <Text
              style={[styles.legendText, overSpend && styles.overText]}
            >
              {overSpend
                ? `${formatCurrency(
                    summary.spentCents - (allocated ?? 0),
                    summary.currency,
                  )} over`
                : `${formatCurrency(
                    (allocated ?? 0) - summary.spentCents,
                    summary.currency,
                  )} left`}{" "}
              · {formatPercent(percent)}
            </Text>
          </View>
          <View style={styles.metricsRow}>
            <Metric
              label="Planned"
              value={formatCurrency(summary.budgetedCents, summary.currency)}
            />
            <Metric
              label={overPlan ? "Over planned" : "Left to plan"}
              value={formatCurrency(
                Math.abs(
                  summary.remainingToPlanCents ??
                    (allocated ?? 0) - summary.budgetedCents,
                ),
                summary.currency,
              )}
              tone={overPlan ? "danger" : undefined}
            />
            <Metric
              label="Pending"
              value={formatCurrency(summary.pendingCents, summary.currency)}
            />
          </View>
        </>
      ) : (
        <View style={styles.metricsRow}>
          <Metric
            label="Planned"
            value={formatCurrency(summary.budgetedCents, summary.currency)}
          />
          <Metric
            label="Spent"
            value={formatCurrency(summary.spentCents, summary.currency)}
          />
          <Metric
            label="Pending"
            value={formatCurrency(summary.pendingCents, summary.currency)}
          />
        </View>
      )}
    </Card>
  );
}

function Metric({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "danger";
}) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text
        style={[styles.metricValue, tone === "danger" && styles.overText]}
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
    paddingTop: 16,
    paddingBottom: 36,
    gap: 14,
  },
  denied: {
    padding: 20,
  },
  header: {
    gap: 6,
  },
  eyebrow: {
    color: colors.forestMid,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.5,
    textTransform: "uppercase",
  },
  title: {
    color: colors.forestDeep,
    fontFamily: fonts.serif,
    fontSize: 31,
    fontWeight: "700",
    letterSpacing: -0.5,
  },
  intro: {
    color: colors.inkSoft,
    fontSize: 13.5,
    lineHeight: 20,
  },
  yearCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 11,
    paddingHorizontal: 13,
  },
  yearCopy: {
    alignItems: "center",
    gap: 1,
  },
  yearLabel: {
    color: colors.inkFaint,
    fontSize: 9.5,
    fontWeight: "800",
    letterSpacing: 1.1,
    textTransform: "uppercase",
  },
  yearValue: {
    color: colors.forestDeep,
    fontFamily: fonts.serif,
    fontSize: 21,
    fontWeight: "700",
  },
  list: {
    gap: 12,
  },
  orgCard: {
    gap: 11,
  },
  orgHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 10,
  },
  orgCopy: {
    flex: 1,
    gap: 2,
  },
  orgName: {
    color: colors.forestDeep,
    fontFamily: fonts.serif,
    fontSize: 20,
    fontWeight: "700",
  },
  orgMeta: {
    color: colors.inkFaint,
    fontSize: 11.5,
    fontWeight: "600",
  },
  allocationBadge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  allocationBadgeSet: {
    backgroundColor: colors.forest,
  },
  allocationBadgeEmpty: {
    backgroundColor: colors.bgDeep,
  },
  allocationBadgeText: {
    fontSize: 11.5,
    fontWeight: "800",
  },
  allocationBadgeTextSet: {
    color: colors.lime,
  },
  allocationBadgeTextEmpty: {
    color: colors.inkFaint,
  },
  legendRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 6,
  },
  legendText: {
    color: colors.inkSoft,
    fontSize: 11.5,
    fontWeight: "600",
  },
  legendStrong: {
    color: colors.ink,
    fontWeight: "800",
  },
  overText: {
    color: colors.danger,
    fontWeight: "800",
  },
  metricsRow: {
    flexDirection: "row",
    gap: 8,
    paddingTop: 9,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  metric: {
    flex: 1,
    gap: 2,
  },
  metricLabel: {
    color: colors.inkFaint,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  metricValue: {
    color: colors.ink,
    fontSize: 12.5,
    fontWeight: "700",
  },
  note: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 9,
    padding: 13,
    borderRadius: 14,
    backgroundColor: colors.forestSoft,
  },
  noteText: {
    flex: 1,
    color: colors.inkSoft,
    fontSize: 12,
    lineHeight: 18,
    fontWeight: "600",
  },
  modalButton: {
    flex: 1,
  },
});

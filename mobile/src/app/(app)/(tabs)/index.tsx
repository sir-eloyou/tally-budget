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
import { router } from "expo-router";
import { useAuth } from "@/ctx";
import {
  fetchActivities,
  type ActivitiesResponse,
  type CurrencyTotals,
  type OrgBudgetSummary,
} from "@/lib/api";
import { useApiQuery } from "@/lib/useApiQuery";
import { formatCurrency } from "@/lib/format";
import {
  ACTIVITY_STATUSES,
  ROLE_LABELS,
  type ActivityStatus,
} from "@/lib/types";
import { colors, fonts } from "@/theme";
import { ActivityCard } from "@/components/ActivityCard";
import {
  Banner,
  Button,
  ChoiceChips,
  EmptyState,
  ErrorState,
  Eyebrow,
  LoadingState,
  SectionHeading,
  StatCard,
} from "@/components/ui";

type Filter = "all" | ActivityStatus;

const FILTER_LABELS: Record<Filter, string> = {
  all: "All",
  planned: "Awaiting approval",
  approved: "Approved",
  closed: "Closed",
};

function activityStats(
  response: ActivitiesResponse,
  organization: string | null,
): {
  label: string;
  cards: {
    icon: "wallet-outline" | "receipt-outline" | "cash-outline";
    label: string;
    value: string;
    hint: string;
    tone: "forest" | "clay" | "lime";
    featured?: boolean;
  }[];
} | null {
  if (!response.permissions.canViewFinancials) return null;

  const allocation: OrgBudgetSummary | undefined =
    organization !== null
      ? response.budgetSummaries.find(
          (row) =>
            row.organization === organization && row.allocatedCents !== null,
        )
      : undefined;

  if (allocation && organization) {
    const over = allocation.spentCents > (allocation.allocatedCents ?? 0);
    const left = Math.abs((allocation.allocatedCents ?? 0) - allocation.spentCents);
    return {
      label: `${organization} · ${allocation.year} budget allocation`,
      cards: [
        {
          icon: "wallet-outline",
          label: "Total allocated",
          value: formatCurrency(allocation.allocatedCents ?? 0, allocation.currency),
          hint: `${organization} · ${allocation.year} allocation`,
          tone: "forest",
          featured: true,
        },
        {
          icon: "receipt-outline",
          label: "Total spent",
          value: formatCurrency(allocation.spentCents, allocation.currency),
          hint:
            allocation.pendingCents > 0
              ? `${formatCurrency(allocation.pendingCents, allocation.currency)} awaiting verification`
              : `${allocation.activityCount} ${allocation.activityCount === 1 ? "activity" : "activities"} in ${allocation.year}`,
          tone: "clay",
        },
        {
          icon: "cash-outline",
          label: over ? "Over allocation" : "Left to spend",
          value: formatCurrency(left, allocation.currency),
          hint: "Allocated minus verified spending",
          tone: over ? "clay" : "lime",
        },
      ],
    };
  }

  const totals: CurrencyTotals[] =
    response.totals.length > 0
      ? response.totals
      : [
          {
            currency: response.wardCurrency,
            budgetCents: 0,
            spentCents: 0,
            pendingCents: 0,
            remainingCents: 0,
            receiptCount: 0,
            activityCount: 0,
          },
        ];

  const primary = totals[0];
  const over = primary.remainingCents < 0;
  return {
    label:
      totals.length > 1
        ? `${primary.currency} totals · ${organization ?? "Ward"}`
        : organization
          ? `${organization} totals`
          : "Ward totals",
    cards: [
      {
        icon: "wallet-outline",
        label: "Total budgeted",
        value: formatCurrency(primary.budgetCents, primary.currency),
        hint:
          primary.activityCount === 0
            ? "No activities yet"
            : `${primary.activityCount} ${primary.activityCount === 1 ? "activity" : "activities"} on the books`,
        tone: "forest",
        featured: true,
      },
      {
        icon: "receipt-outline",
        label: "Total spent",
        value: formatCurrency(primary.spentCents, primary.currency),
        hint:
          primary.pendingCents > 0
            ? `${primary.receiptCount} ${primary.receiptCount === 1 ? "receipt" : "receipts"} · ${formatCurrency(primary.pendingCents, primary.currency)} pending`
            : `${primary.receiptCount} ${primary.receiptCount === 1 ? "receipt" : "receipts"} on file`,
        tone: "clay",
      },
      {
        icon: "cash-outline",
        label: over ? "Over budget" : "Left to spend",
        value: formatCurrency(Math.abs(primary.remainingCents), primary.currency),
        hint: organization
          ? `Across ${organization} activities`
          : "Across all ward activities",
        tone: over ? "clay" : "lime",
      },
    ],
  };
}

export default function HomeScreen() {
  const { session } = useAuth();
  const token = session?.token ?? "";
  const [filter, setFilter] = useState<Filter>("all");

  const load = useCallback(
    (signal: AbortSignal) => fetchActivities(token, signal),
    [token],
  );
  const { data, loading, refreshing, error, refresh, reload } =
    useApiQuery<ActivitiesResponse>(session ? load : null);

  const activities = useMemo(() => data?.activities ?? [], [data]);
  const filtered = useMemo(
    () =>
      filter === "all"
        ? activities
        : activities.filter((activity) => activity.status === filter),
    [activities, filter],
  );
  const stats = data
    ? activityStats(
        data,
        session?.user.role === "leader" ? session.user.organization : null,
      )
    : null;

  if (!session) return null;

  const { user, ward } = session;
  const isMember = user.role === "member";
  const firstName = user.name.split(" ")[0] || user.name;
  const canPlan = data?.permissions.canCreateActivity ?? false;
  const statusOptions = ["all", ...ACTIVITY_STATUSES] as const;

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
          <View style={styles.monogram}>
            <Text style={styles.monogramText}>TB</Text>
          </View>
          <View style={styles.headerText}>
            <Eyebrow>Tally Budget</Eyebrow>
            <Text style={styles.wardName}>{ward?.name ?? "Your ward"}</Text>
          </View>
          <View style={styles.headerBadge}>
            <Ionicons
              name="shield-checkmark-outline"
              size={16}
              color={colors.forest}
            />
          </View>
        </View>

        <View style={styles.hero}>
          <Text style={styles.greeting}>Welcome back,</Text>
          <Text style={styles.name}>{firstName}</Text>
          <View style={styles.badgeRow}>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>
                {ROLE_LABELS[user.role] ?? user.role}
              </Text>
            </View>
            {user.organization ? (
              <View style={styles.badgeSoft}>
                <Text style={styles.badgeTextSoft}>{user.organization}</Text>
              </View>
            ) : null}
          </View>
        </View>

        {isMember ? (
          <Banner
            tone="info"
            title="Activity information only"
            text="Budgets, expenses, and receipts stay private to ward leadership."
          />
        ) : null}

        {canPlan ? (
          <Button
            label="Plan an activity"
            icon="add-circle-outline"
            size="lg"
            onPress={() => router.push("/activities/new")}
          />
        ) : null}

        {loading && !data ? (
          <LoadingState label="Loading ward activities…" />
        ) : error && !data ? (
          <ErrorState message={error} onRetry={reload} />
        ) : data ? (
          <>
            {stats ? (
              <View style={styles.statsGroup}>
                <Text style={styles.statsLabel}>{stats.label}</Text>
                {stats.cards.map((card) => (
                  <StatCard key={card.label} {...card} />
                ))}
              </View>
            ) : null}

            <SectionHeading
              eyebrow={
                isMember
                  ? "Ward & auxiliary activities"
                  : user.role === "leader" && user.organization
                    ? `${user.organization} activities`
                    : "Ward & auxiliary activities"
              }
              title={
                isMember ? "What the ward is planning" : "Where the budget is going"
              }
              subtitle={
                activities.length > 0
                  ? `${activities.length} ${activities.length === 1 ? "activity" : "activities"} in view`
                  : undefined
              }
            />

            {activities.length > 0 ? (
              <ChoiceChips
                options={statusOptions}
                value={filter}
                onChange={setFilter}
                labels={FILTER_LABELS}
              />
            ) : null}

            {error ? (
              <Banner tone="error" text={error} />
            ) : null}

            {activities.length === 0 ? (
              <EmptyState
                icon="document-text-outline"
                title={
                  isMember
                    ? "No ward activities yet"
                    : user.role === "leader" && user.organization
                      ? `No ${user.organization} activities yet`
                      : "No ward activities yet"
                }
                body={
                  isMember
                    ? "No activities have been posted yet. Check back soon to see what the ward and its auxiliaries are planning."
                    : user.role === "leader" && user.organization
                      ? `Start with the next ${user.organization} activity you're planning. Set a budget within your allocation, then log expenses with receipts as you go.`
                      : "Start with the next ward or auxiliary activity you're planning — a picnic, a service project, youth camp, or a Relief Society night. Then log expenses as you go, each one with a receipt."
                }
                action={
                  canPlan ? (
                    <Button
                      label="Plan your first activity"
                      icon="add-circle-outline"
                      onPress={() => router.push("/activities/new")}
                    />
                  ) : undefined
                }
              />
            ) : filtered.length === 0 ? (
              <EmptyState
                icon="funnel-outline"
                title="No activities match this filter"
                body="Try a different status to see the rest of the ward's activities."
                action={
                  <Button
                    label="Show all activities"
                    variant="secondary"
                    onPress={() => setFilter("all")}
                  />
                }
              />
            ) : (
              <View style={styles.list}>
                {filtered.map((activity) => (
                  <ActivityCard
                    key={activity.id}
                    activity={activity}
                    onPress={() =>
                      router.push({
                        pathname: "/activities/[id]",
                        params: { id: activity.id },
                      })
                    }
                  />
                ))}
              </View>
            )}

            {!isMember && activities.length > 0 ? (
              <View style={styles.footNote}>
                <Ionicons
                  name="receipt-outline"
                  size={16}
                  color={colors.forest}
                />
                <Text style={styles.footNoteText}>
                  No receipt, no expense. Submitted expenses count toward the
                  activity total only after the ward clerk verifies them.
                </Text>
              </View>
            ) : null}
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 36,
    gap: 16,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
  },
  monogram: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: colors.forest,
    alignItems: "center",
    justifyContent: "center",
  },
  monogramText: {
    color: colors.lime,
    fontSize: 16,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  headerText: {
    flex: 1,
  },
  wardName: {
    color: colors.forestDeep,
    fontFamily: fonts.serif,
    fontSize: 20,
    fontWeight: "700",
    marginTop: 1,
  },
  headerBadge: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.forestSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  hero: {
    gap: 3,
  },
  greeting: {
    color: colors.inkSoft,
    fontSize: 14,
  },
  name: {
    color: colors.forestDeep,
    fontFamily: fonts.serif,
    fontSize: 34,
    fontWeight: "700",
    letterSpacing: -0.5,
  },
  badgeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
    marginTop: 7,
  },
  badge: {
    backgroundColor: colors.forest,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  badgeText: {
    color: colors.lime,
    fontSize: 11.5,
    fontWeight: "800",
  },
  badgeSoft: {
    backgroundColor: colors.limeSoft,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  badgeTextSoft: {
    color: colors.limeDeep,
    fontSize: 11.5,
    fontWeight: "800",
  },
  statsGroup: {
    gap: 10,
  },
  statsLabel: {
    color: colors.inkFaint,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.1,
    textTransform: "uppercase",
    marginLeft: 2,
  },
  list: {
    gap: 14,
  },
  footNote: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 9,
    padding: 13,
    borderRadius: 14,
    backgroundColor: colors.forestSoft,
  },
  footNoteText: {
    flex: 1,
    color: colors.inkSoft,
    fontSize: 12,
    lineHeight: 18,
    fontWeight: "600",
  },
});

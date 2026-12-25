import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import {
  formatCurrency,
  formatDateRange,
  formatPercent,
} from "@/lib/format";
import {
  hasFinancials,
  type ActivityListItem,
} from "@/lib/api";
import { colors, fonts, shadows } from "@/theme";
import { ProgressBar } from "@/components/ui";
import { ActivityCategoryPill, ActivityStatusPill } from "@/components/pills";

export function ActivityCard({
  activity,
  onPress,
}: {
  activity: ActivityListItem;
  onPress: () => void;
}) {
  const financial = hasFinancials(activity);
  const isOver = financial && activity.remainingCents < 0;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Open ${activity.name}`}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
    >
      <View style={styles.topRow}>
        <View style={styles.pills}>
          <ActivityCategoryPill category={activity.category} />
          <ActivityStatusPill status={activity.status} />
        </View>
        <View style={styles.arrow}>
          <Ionicons name="arrow-up-outline" size={18} color={colors.forest} />
        </View>
      </View>

      <View style={styles.copy}>
        <Text style={styles.name}>{activity.name}</Text>
        <Text
          style={[
            styles.description,
            !activity.description && styles.descriptionPlaceholder,
          ]}
          numberOfLines={2}
        >
          {activity.description || "No description added."}
        </Text>
      </View>

      <View style={styles.dates}>
        <Ionicons name="calendar-outline" size={14} color={colors.inkFaint} />
        <Text style={styles.datesText}>
          {formatDateRange(activity.startDate, activity.endDate)}
        </Text>
      </View>

      {financial ? (
        <>
          <View style={styles.progressBox}>
            <View style={styles.progressLabelRow}>
              <Text style={styles.progressText}>
                Spent{" "}
                <Text style={styles.progressStrong}>
                  {formatCurrency(activity.spentCents, activity.currency)}
                </Text>
              </Text>
              <Text style={styles.progressText}>
                of {formatCurrency(activity.budgetCents, activity.currency)}
              </Text>
            </View>
            <ProgressBar percent={activity.percentUsed} over={isOver} />
            <View style={styles.progressFoot}>
              <Text style={styles.progressFootText}>
                {formatPercent(activity.percentUsed)} used
                {activity.pendingCents > 0
                  ? ` · ${formatCurrency(activity.pendingCents, activity.currency)} pending`
                  : ""}
              </Text>
              <Text
                style={[
                  styles.progressFootText,
                  isOver && styles.overText,
                ]}
              >
                {isOver
                  ? `${formatCurrency(-activity.remainingCents, activity.currency)} over`
                  : `${formatCurrency(activity.remainingCents, activity.currency)} left`}
              </Text>
            </View>
          </View>

          <View style={styles.footer}>
            <View style={styles.footerItem}>
              <Ionicons
                name="document-text-outline"
                size={15}
                color={colors.inkFaint}
              />
              <Text style={styles.footerText}>
                {activity.currency} ·{" "}
                {activity.receiptCount === 0
                  ? "No receipts yet"
                  : `${activity.receiptCount} ${activity.receiptCount === 1 ? "receipt" : "receipts"} on file`}
              </Text>
            </View>
            <View style={styles.footerItem}>
              <Text style={styles.viewLink}>View</Text>
              <Ionicons name="arrow-forward" size={14} color={colors.forest} />
            </View>
          </View>
        </>
      ) : (
        <View style={styles.footer}>
          <View style={styles.footerItem}>
            <Ionicons
              name="calendar-outline"
              size={15}
              color={colors.inkFaint}
            />
            <Text style={styles.footerText}>
              {activity.status === "planned"
                ? "Awaiting approval"
                : activity.status === "approved"
                  ? "Approved"
                  : "Closed"}
            </Text>
          </View>
          <View style={styles.footerItem}>
            <Text style={styles.viewLink}>View</Text>
            <Ionicons name="arrow-forward" size={14} color={colors.forest} />
          </View>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.paper,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 18,
    gap: 13,
    ...shadows.soft,
  },
  cardPressed: {
    opacity: 0.86,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  pills: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    flex: 1,
  },
  arrow: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.paperSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  copy: {
    gap: 4,
  },
  name: {
    color: colors.forestDeep,
    fontFamily: fonts.serif,
    fontSize: 22,
    fontWeight: "700",
    letterSpacing: -0.2,
  },
  description: {
    color: colors.inkSoft,
    fontSize: 13.5,
    lineHeight: 20,
  },
  descriptionPlaceholder: {
    color: colors.inkFaint,
    fontStyle: "italic",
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
  progressBox: {
    gap: 8,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.paperSoft,
  },
  progressLabelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 6,
  },
  progressText: {
    color: colors.inkSoft,
    fontSize: 12,
  },
  progressStrong: {
    color: colors.ink,
    fontWeight: "800",
  },
  progressFoot: {
    flexDirection: "row",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 6,
  },
  progressFootText: {
    color: colors.inkFaint,
    fontSize: 11.5,
    fontWeight: "600",
  },
  overText: {
    color: colors.danger,
    fontWeight: "800",
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 8,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  footerItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  footerText: {
    color: colors.inkFaint,
    fontSize: 11.5,
    fontWeight: "600",
  },
  viewLink: {
    color: colors.forest,
    fontSize: 12,
    fontWeight: "800",
  },
});

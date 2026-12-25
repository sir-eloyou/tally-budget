import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { formatBytes, formatCurrency, formatDate } from "@/lib/format";
import type { Expense } from "@/lib/api";
import { colors, fonts } from "@/theme";
import { Button, Card } from "@/components/ui";
import { expenseIcon } from "@/components/icons";
import { ExpenseStatusPill } from "@/components/pills";

export function ExpenseCard({
  expense,
  currency,
  canReview,
  canDelete,
  busy = false,
  onViewReceipt,
  onVerify,
  onReject,
  onReimburse,
  onDelete,
}: {
  expense: Expense;
  currency: string;
  canReview: boolean;
  canDelete: boolean;
  busy?: boolean;
  onViewReceipt: () => void;
  onVerify: () => void;
  onReject: () => void;
  onReimburse: () => void;
  onDelete: () => void;
}) {
  const showVerify = canReview && expense.status === "submitted";
  const showReimburse = canReview && expense.status === "verified";

  return (
    <Card style={styles.card}>
      <View style={styles.top}>
        <View style={styles.iconBox}>
          <Ionicons
            name={expenseIcon(expense.category)}
            size={18}
            color={colors.clayDeep}
          />
        </View>
        <View style={styles.copy}>
          <Text style={styles.title}>{expense.title}</Text>
          <Text style={styles.meta}>
            {expense.category} · {formatDate(expense.date)}
          </Text>
        </View>
        <Text style={styles.amount}>
          {formatCurrency(expense.amountCents, currency)}
        </Text>
      </View>

      {expense.note ? <Text style={styles.note}>{expense.note}</Text> : null}

      <View style={styles.statusRow}>
        <ExpenseStatusPill status={expense.status} />
        {expense.status === "rejected" && expense.reviewNote ? (
          <Text style={styles.reviewNote}>{expense.reviewNote}</Text>
        ) : null}
      </View>

      <Pressable
        onPress={onViewReceipt}
        accessibilityRole="button"
        accessibilityLabel={`View receipt ${expense.receipt.fileName}`}
        style={({ pressed }) => [
          styles.receiptRow,
          pressed && styles.pressed,
        ]}
      >
        <Ionicons
          name={
            expense.receipt.mimeType.startsWith("image/")
              ? "image-outline"
              : "document-text-outline"
          }
          size={16}
          color={colors.forest}
        />
        <View style={styles.receiptCopy}>
          <Text style={styles.receiptName} numberOfLines={1}>
            {expense.receipt.fileName}
          </Text>
          <Text style={styles.receiptMeta}>
            {formatBytes(expense.receipt.size)} · Receipt on file
          </Text>
        </View>
        <Ionicons
          name="chevron-forward"
          size={16}
          color={colors.inkFaint}
        />
      </Pressable>

      {showVerify || showReimburse || canDelete ? (
        <View style={styles.actions}>
          {showVerify ? (
            <>
              <Button
                label="Verify"
                icon="checkmark"
                size="sm"
                variant="primary"
                loading={busy}
                onPress={onVerify}
              />
              <Button
                label="Reject"
                icon="close"
                size="sm"
                variant="dangerGhost"
                disabled={busy}
                onPress={onReject}
              />
            </>
          ) : null}
          {showReimburse ? (
            <Button
              label="Mark reimbursed"
              icon="cash-outline"
              size="sm"
              variant="secondary"
              loading={busy}
              onPress={onReimburse}
            />
          ) : null}
          {canDelete ? (
            <Button
              label="Remove"
              icon="trash-outline"
              size="sm"
              variant="dangerGhost"
              disabled={busy}
              onPress={onDelete}
            />
          ) : null}
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 11,
    padding: 15,
  },
  top: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 11,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: colors.claySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  copy: {
    flex: 1,
    gap: 2,
    minWidth: 0,
  },
  title: {
    color: colors.ink,
    fontSize: 14.5,
    fontWeight: "700",
  },
  meta: {
    color: colors.inkFaint,
    fontSize: 11.5,
    fontWeight: "600",
  },
  amount: {
    color: colors.forestDeep,
    fontFamily: fonts.serif,
    fontSize: 17,
    fontWeight: "700",
  },
  note: {
    color: colors.inkSoft,
    fontSize: 12.5,
    lineHeight: 18,
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
  },
  reviewNote: {
    color: colors.dangerDeep,
    fontSize: 11.5,
    fontWeight: "600",
    flex: 1,
  },
  receiptRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.paperSoft,
  },
  pressed: {
    opacity: 0.75,
  },
  receiptCopy: {
    flex: 1,
    gap: 1,
    minWidth: 0,
  },
  receiptName: {
    color: colors.ink,
    fontSize: 12,
    fontWeight: "700",
  },
  receiptMeta: {
    color: colors.inkFaint,
    fontSize: 10.5,
    fontWeight: "600",
  },
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
});

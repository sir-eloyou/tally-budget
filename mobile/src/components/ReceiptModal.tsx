import { useState } from "react";
import { Image, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { formatBytes } from "@/lib/format";
import { receiptHeaders, receiptUrl, type Expense } from "@/lib/api";
import { colors } from "@/theme";
import { Banner, ModalSheet, Pill } from "@/components/ui";

const { maxHeight } = { maxHeight: 420 };

export function ReceiptModal({
  expense,
  token,
  onClose,
}: {
  expense: Expense | null;
  token: string;
  onClose: () => void;
}) {
  const { width } = useWindowDimensions();
  const [failed, setFailed] = useState(false);

  if (!expense) return null;
  const isImage = expense.receipt.mimeType.startsWith("image/");
  const imageWidth = Math.min(width - 40, 620);

  return (
    <ModalSheet
      visible
      title="Receipt"
      subtitle={expense.title}
      onClose={onClose}
    >
      <View style={styles.metaRow}>
        <Pill
          label={isImage ? "Photo" : "PDF"}
          background={colors.forestSoft}
          color={colors.forest}
          icon={isImage ? "image-outline" : "document-text-outline"}
        />
        <Text style={styles.metaText}>
          {expense.receipt.fileName} · {formatBytes(expense.receipt.size)}
        </Text>
      </View>

      {isImage ? (
        failed ? (
          <Banner
            tone="error"
            text="The receipt image could not be loaded. Check your connection and try again."
          />
        ) : (
          <View style={styles.imageFrame}>
            <Image
              source={{
                uri: receiptUrl(expense.receipt.id),
                headers: receiptHeaders(token),
              }}
              onError={() => setFailed(true)}
              resizeMode="contain"
              style={{ width: imageWidth, height: maxHeight }}
              accessibilityLabel={`Receipt for ${expense.title}`}
            />
          </View>
        )
      ) : (
        <View style={styles.pdfBox}>
          <View style={styles.pdfIcon}>
            <Ionicons
              name="document-text-outline"
              size={30}
              color={colors.forest}
            />
          </View>
          <Text style={styles.pdfTitle}>PDF receipt on file</Text>
          <Text style={styles.pdfText}>
            PDF receipts can be opened from the ward website. The file is
            stored securely and only visible to ward leadership.
          </Text>
        </View>
      )}
    </ModalSheet>
  );
}

const styles = StyleSheet.create({
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
  },
  metaText: {
    color: colors.inkSoft,
    fontSize: 12,
    fontWeight: "600",
    flex: 1,
  },
  imageFrame: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.paper,
    overflow: "hidden",
    alignItems: "center",
  },
  pdfBox: {
    alignItems: "center",
    gap: 8,
    padding: 26,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.paper,
  },
  pdfIcon: {
    width: 58,
    height: 58,
    borderRadius: 18,
    backgroundColor: colors.forestSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  pdfTitle: {
    color: colors.forestDeep,
    fontSize: 15,
    fontWeight: "800",
  },
  pdfText: {
    color: colors.inkSoft,
    fontSize: 13,
    lineHeight: 19,
    textAlign: "center",
  },
});

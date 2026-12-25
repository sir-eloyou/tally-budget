import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import {
  ApiError,
  createExpense,
  type Expense,
} from "@/lib/api";
import {
  formatBytes,
  formatCurrency,
  isValidDateString,
  parseMoneyToCents,
  todayIso,
} from "@/lib/format";
import {
  ALLOWED_RECEIPT_TYPES,
  EXPENSE_CATEGORIES,
  MAX_RECEIPT_BYTES,
  type CurrencyCode,
  type ExpenseCategory,
} from "@/lib/types";
import { colors } from "@/theme";
import {
  Banner,
  Button,
  ChoiceChips,
  Field,
  ModalSheet,
  TextField,
} from "@/components/ui";

interface PickedReceipt {
  uri: string;
  name: string;
  type: string;
  size?: number;
  file?: File | null;
}

function mimeFromName(name: string): string {
  const lower = name.toLowerCase();
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".pdf")) return "application/pdf";
  return "";
}

function normalizeMime(type: string | null | undefined, name: string): string {
  const candidate = (type || "").toLowerCase();
  if ((ALLOWED_RECEIPT_TYPES as readonly string[]).includes(candidate)) {
    return candidate;
  }
  return mimeFromName(name);
}

function fileExtension(mime: string): string {
  if (mime === "image/png") return "png";
  if (mime === "image/webp") return "webp";
  if (mime === "application/pdf") return "pdf";
  return "jpg";
}

function receiptError(name: string, type: string, size?: number): string | null {
  if (!type) return "Receipts must be a JPG, PNG, WebP, or PDF file.";
  if (size !== undefined && size > MAX_RECEIPT_BYTES) {
    return "That receipt is larger than 8 MB. Please choose a smaller file.";
  }
  return null;
}

export function ExpenseFormSheet({
  token,
  activityId,
  activityName,
  currency,
  onClose,
  onSaved,
}: {
  token: string;
  activityId: string;
  activityName: string;
  currency: CurrencyCode;
  onClose: () => void;
  onSaved: (expense: Expense) => void;
}) {
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<ExpenseCategory>("Refreshments");
  const [date, setDate] = useState(todayIso());
  const [note, setNote] = useState("");
  const [receipt, setReceipt] = useState<PickedReceipt | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function clearError(key: string) {
    setErrors((previous) => {
      if (!previous[key]) return previous;
      const next = { ...previous };
      delete next[key];
      return next;
    });
    if (formError) setFormError(null);
  }

  function acceptReceipt(picked: PickedReceipt) {
    const type = normalizeMime(picked.type, picked.name);
    const size = picked.size ?? picked.file?.size;
    const issue = receiptError(picked.name, type, size);
    if (issue) {
      setErrors((previous) => ({ ...previous, receipt: issue }));
      return;
    }
    setReceipt({ ...picked, type, size });
    clearError("receipt");
  }

  async function pickImage(source: "library" | "camera") {
    setFormError(null);
    try {
      let result: ImagePicker.ImagePickerResult;
      if (source === "camera") {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
          setFormError("Camera access is needed to photograph a receipt.");
          return;
        }
        result = await ImagePicker.launchCameraAsync({
          mediaTypes: ["images"],
          quality: 0.8,
        });
      } else {
        const permission =
          await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permission.granted) {
          setFormError("Photo access is needed to attach a receipt.");
          return;
        }
        result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ["images"],
          quality: 0.8,
        });
      }
      if (result.canceled || !result.assets[0]) return;
      const asset = result.assets[0];
      const type = normalizeMime(asset.mimeType, asset.fileName ?? "");
      const name =
        asset.fileName || `receipt-${Date.now()}.${fileExtension(type || "image/jpeg")}`;
      acceptReceipt({
        uri: asset.uri,
        name,
        type: type || "image/jpeg",
        size: asset.fileSize,
        file: (asset as { file?: File }).file ?? null,
      });
    } catch {
      setFormError("Could not open the photo picker. Please try again.");
    }
  }

  async function pickDocument() {
    setFormError(null);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["image/jpeg", "image/png", "image/webp", "application/pdf"],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled || !result.assets[0]) return;
      const asset = result.assets[0];
      const type = normalizeMime(asset.mimeType, asset.name);
      acceptReceipt({
        uri: asset.uri,
        name: asset.name,
        type: type || mimeFromName(asset.name),
        size: asset.size,
        file: asset.file ?? null,
      });
    } catch {
      setFormError("Could not open the file picker. Please try again.");
    }
  }

  async function handleSubmit() {
    if (submitting) return;
    const nextErrors: Record<string, string> = {};
    const cleanTitle = title.trim();
    const cleanAmount = amount.trim();

    if (cleanTitle.length < 2) {
      nextErrors.title = "Describe the expense in at least 2 characters.";
    }
    const amountCents = parseMoneyToCents(cleanAmount);
    if (amountCents === null || amountCents <= 0) {
      nextErrors.amount = `Enter an amount greater than ${formatCurrency(0, currency)}.`;
    }
    if (!isValidDateString(date)) {
      nextErrors.date = "Use the format YYYY-MM-DD.";
    }
    if (!receipt) {
      nextErrors.receipt = "Attach a photo or PDF of the receipt.";
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    setFormError(null);
    try {
      const result = await createExpense(token, activityId, {
        title: cleanTitle,
        amount: cleanAmount,
        category,
        date,
        note: note.trim(),
        receipt: receipt as PickedReceipt,
      });
      onSaved(result.expense);
    } catch (caught) {
      setFormError(
        caught instanceof ApiError
          ? caught.message
          : "Could not log the expense. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ModalSheet
      visible
      title="Log an expense"
      subtitle={`For ${activityName}`}
      onClose={() => {
        if (!submitting) onClose();
      }}
      footer={
        <>
          <Button
            label="Cancel"
            variant="ghost"
            style={styles.footerButton}
            disabled={submitting}
            onPress={onClose}
          />
          <Button
            label="Log expense"
            icon="receipt-outline"
            style={styles.footerButton}
            loading={submitting}
            onPress={() => void handleSubmit()}
          />
        </>
      }
    >
      <Text style={styles.ruleNote}>
        Every expense needs a receipt. It is submitted to the ward clerk for
        verification.
      </Text>

      {formError ? <Banner tone="error" text={formError} /> : null}

      <Field label="Expense title" error={errors.title}>
        <TextField
          value={title}
          onChangeText={(value) => {
            setTitle(value);
            clearError("title");
          }}
          placeholder="e.g. Burgers and buns"
          maxLength={80}
          editable={!submitting}
          error={errors.title}
        />
      </Field>

      <View style={styles.row}>
        <View style={styles.flex}>
          <Field
            label="Amount"
            error={errors.amount}
            hint={`Amount in ${currency}.`}
          >
            <TextField
              value={amount}
              onChangeText={(value) => {
                setAmount(value);
                clearError("amount");
              }}
              placeholder="0.00"
              keyboardType="decimal-pad"
              editable={!submitting}
              error={errors.amount}
            />
          </Field>
        </View>
        <View style={styles.flex}>
          <Field label="Date" error={errors.date}>
            <TextField
              value={date}
              onChangeText={(value) => {
                setDate(value);
                clearError("date");
              }}
              placeholder="YYYY-MM-DD"
              autoCapitalize="none"
              editable={!submitting}
              error={errors.date}
            />
          </Field>
        </View>
      </View>

      <Field label="Category">
        <ChoiceChips
          options={EXPENSE_CATEGORIES}
          value={category}
          onChange={setCategory}
          disabled={submitting}
        />
      </Field>

      <Field label="Note" optional>
        <TextField
          value={note}
          onChangeText={setNote}
          placeholder="Anything the ward clerk should know about this expense."
          multiline
          maxLength={240}
          editable={!submitting}
        />
      </Field>

      <Field label="Receipt" error={errors.receipt}>
        {receipt ? (
          <View style={styles.fileCard}>
            <View style={styles.fileIcon}>
              <Ionicons
                name={
                  receipt.type === "application/pdf"
                    ? "document-text-outline"
                    : "image-outline"
                }
                size={20}
                color={colors.forest}
              />
            </View>
            <View style={styles.fileCopy}>
              <Text style={styles.fileName} numberOfLines={1}>
                {receipt.name}
              </Text>
              <Text style={styles.fileMeta}>
                {receipt.type === "application/pdf" ? "PDF" : "Photo"}
                {receipt.size !== undefined
                  ? ` · ${formatBytes(receipt.size)}`
                  : ""}
              </Text>
            </View>
            <Pressable
              onPress={() => {
                if (submitting) return;
                setReceipt(null);
              }}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Remove receipt"
            >
              <Ionicons name="close-circle" size={22} color={colors.inkFaint} />
            </Pressable>
          </View>
        ) : (
          <View style={styles.pickerRow}>
            <Button
              label="Photo"
              icon="image-outline"
              variant="secondary"
              size="sm"
              disabled={submitting}
              onPress={() => void pickImage("library")}
            />
            <Button
              label="Camera"
              icon="camera-outline"
              variant="secondary"
              size="sm"
              disabled={submitting}
              onPress={() => void pickImage("camera")}
            />
            <Button
              label="PDF / file"
              icon="document-text-outline"
              variant="secondary"
              size="sm"
              disabled={submitting}
              onPress={() => void pickDocument()}
            />
          </View>
        )}
      </Field>
    </ModalSheet>
  );
}

const styles = StyleSheet.create({
  ruleNote: {
    color: colors.inkSoft,
    fontSize: 12.5,
    lineHeight: 18,
    backgroundColor: colors.paperSoft,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    padding: 11,
  },
  row: {
    flexDirection: "row",
    gap: 10,
  },
  flex: {
    flex: 1,
  },
  pickerRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  fileCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 11,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.paperSoft,
  },
  fileIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: colors.forestSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  fileCopy: {
    flex: 1,
    gap: 1,
    minWidth: 0,
  },
  fileName: {
    color: colors.ink,
    fontSize: 13,
    fontWeight: "700",
  },
  fileMeta: {
    color: colors.inkFaint,
    fontSize: 11,
    fontWeight: "600",
  },
  footerButton: {
    flex: 1,
  },
});

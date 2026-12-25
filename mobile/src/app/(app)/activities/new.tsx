import { useCallback, useMemo, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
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
  ApiError,
  createActivity,
  fetchAllocations,
  type AllocationsResponse,
} from "@/lib/api";
import { useApiQuery } from "@/lib/useApiQuery";
import {
  currencySymbol,
  formatCurrency,
  isValidDateString,
  parseMoneyToCents,
  todayIso,
} from "@/lib/format";
import {
  ACTIVITY_CATEGORIES,
  CURRENCIES,
  DEFAULT_CURRENCY,
  getCurrency,
  isCurrencyCode,
  type ActivityCategory,
  type CurrencyCode,
} from "@/lib/types";
import { colors, fonts } from "@/theme";
import {
  Banner,
  Button,
  Card,
  ChoiceChips,
  Eyebrow,
  Field,
  IconButton,
  ModalSheet,
  TextField,
} from "@/components/ui";

type FieldErrors = Partial<
  Record<"name" | "budget" | "startDate" | "endDate", string>
>;

export default function NewActivityScreen() {
  const { session } = useAuth();
  const token = session?.token ?? "";
  const user = session?.user;
  const ward = session?.ward;

  const isOrgLeader = user?.role === "leader" && Boolean(user.organization);
  const categories: readonly ActivityCategory[] = isOrgLeader
    ? [user?.organization as ActivityCategory]
    : ACTIVITY_CATEGORIES;

  const defaultCurrency: CurrencyCode = isCurrencyCode(ward?.currency)
    ? ward.currency
    : DEFAULT_CURRENCY;

  const [name, setName] = useState("");
  const [category, setCategory] = useState<ActivityCategory>(
    isOrgLeader ? (user?.organization as ActivityCategory) : "Ward Activity",
  );
  const [currency, setCurrency] = useState<CurrencyCode>(defaultCurrency);
  const [budget, setBudget] = useState("");
  const [startDate, setStartDate] = useState(todayIso());
  const [endDate, setEndDate] = useState("");
  const [description, setDescription] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [currencyPickerOpen, setCurrencyPickerOpen] = useState(false);

  const loadAllocations = useCallback(
    (signal: AbortSignal) => fetchAllocations(token, undefined, signal),
    [token],
  );
  const { data: allocationData } = useApiQuery<AllocationsResponse>(
    token ? loadAllocations : null,
  );

  const selectedAllocation = useMemo(
    () =>
      allocationData?.summaries.find(
        (summary) =>
          summary.organization === category && summary.allocatedCents !== null,
      ) ?? null,
    [allocationData, category],
  );

  const selectedCurrency = getCurrency(currency);

  function clearError(field: keyof FieldErrors) {
    setErrors((previous) => {
      if (!previous[field]) return previous;
      const next = { ...previous };
      delete next[field];
      return next;
    });
    if (formError) setFormError(null);
  }

  async function handleSubmit() {
    if (submitting || !token) return;
    const nextErrors: FieldErrors = {};
    const cleanName = name.trim();
    const cleanBudget = budget.trim();

    if (cleanName.length < 2) {
      nextErrors.name = "Give the activity a name of at least 2 characters.";
    }
    const budgetCents = parseMoneyToCents(cleanBudget);
    if (budgetCents === null || budgetCents <= 0) {
      nextErrors.budget = `Enter a budget greater than ${formatCurrency(0, currency)}.`;
    } else if (
      selectedAllocation &&
      selectedAllocation.currency === currency &&
      selectedAllocation.remainingToPlanCents !== null &&
      budgetCents > selectedAllocation.remainingToPlanCents
    ) {
      nextErrors.budget = `This would put ${category} over its ${selectedAllocation.year} allocation. ${formatCurrency(
        Math.max(selectedAllocation.remainingToPlanCents, 0),
        selectedAllocation.currency,
      )} is left to plan.`;
    }
    if (!isValidDateString(startDate)) {
      nextErrors.startDate = "Use the format YYYY-MM-DD.";
    }
    if (endDate) {
      if (!isValidDateString(endDate)) {
        nextErrors.endDate = "Use the format YYYY-MM-DD, or leave it empty.";
      } else if (isValidDateString(startDate) && endDate < startDate) {
        nextErrors.endDate = "The end date can't be before the start date.";
      }
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    setFormError(null);
    try {
      const result = await createActivity(token, {
        name: cleanName,
        description: description.trim(),
        category,
        currency,
        budget: cleanBudget,
        startDate,
        endDate: endDate.trim(),
      });
      router.replace({
        pathname: "/activities/[id]",
        params: { id: result.activity.id },
      });
    } catch (caught) {
      setFormError(
        caught instanceof ApiError
          ? caught.message
          : "Could not create the activity. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (!session) return null;

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.topBar}>
            <IconButton
              icon="arrow-back"
              label="Back to activities"
              onPress={() => router.back()}
            />
            <View style={styles.topBarText}>
              <Eyebrow>New ward activity</Eyebrow>
              <Text style={styles.title}>Plan an activity</Text>
            </View>
          </View>

          <Text style={styles.intro}>
            Name the activity, choose the auxiliary or group, and set a budget
            and timeframe. The bishopric approves the budget before expenses
            can be logged.
          </Text>

          <Card style={styles.formCard}>
            <Banner
              tone="info"
              text="New activities start as Awaiting approval. Leaders and the ward clerk can log expenses once the bishopric approves the budget."
            />

            {formError ? <Banner tone="error" text={formError} /> : null}

            <Field label="Activity name" error={errors.name}>
              <TextField
                value={name}
                onChangeText={(value) => {
                  setName(value);
                  clearError("name");
                }}
                placeholder="e.g. Ward summer picnic"
                maxLength={60}
                editable={!submitting}
                error={errors.name}
              />
            </Field>

            <Field
              label="Auxiliary or group"
              hint={
                isOrgLeader
                  ? `As ${user?.organization} leader, you create activities for your organization.`
                  : undefined
              }
            >
              <ChoiceChips
                options={categories}
                value={category}
                onChange={(value) => {
                  setCategory(value);
                  clearError("budget");
                }}
                disabled={submitting || isOrgLeader}
              />
            </Field>

            <Field label="Currency">
              <Pressable
                onPress={() => !submitting && setCurrencyPickerOpen(true)}
                accessibilityRole="button"
                accessibilityLabel="Choose currency"
                style={({ pressed }) => [
                  styles.selectField,
                  pressed && styles.pressed,
                ]}
              >
                <View style={styles.selectSymbol}>
                  <Text style={styles.selectSymbolText}>
                    {selectedCurrency.symbol}
                  </Text>
                </View>
                <View style={styles.selectCopy}>
                  <Text style={styles.selectValue}>
                    {selectedCurrency.code} — {selectedCurrency.name}
                  </Text>
                </View>
                <Ionicons
                  name="chevron-down"
                  size={18}
                  color={colors.inkFaint}
                />
              </Pressable>
            </Field>

            <Field
              label="Total budget"
              error={errors.budget}
              hint={
                selectedAllocation ? (
                  selectedAllocation.currency === currency ? (
                    `${selectedAllocation.organization} ${selectedAllocation.year} allocation: ${formatCurrency(
                      selectedAllocation.allocatedCents ?? 0,
                      selectedAllocation.currency,
                    )} · ${formatCurrency(
                      Math.max(selectedAllocation.remainingToPlanCents ?? 0, 0),
                      selectedAllocation.currency,
                    )} left to plan.`
                  ) : (
                    `${selectedAllocation.organization}'s ${selectedAllocation.year} allocation is tracked in ${selectedAllocation.currency}; this activity in ${currency} won't count against it.`
                  )
                ) : (
                  `All expenses for this activity use ${currency}.`
                )
              }
            >
              <View style={styles.moneyRow}>
                <View style={styles.moneyPrefix}>
                  <Text style={styles.moneyPrefixText}>
                    {currencySymbol(currency)}
                  </Text>
                </View>
                <TextField
                  value={budget}
                  onChangeText={(value) => {
                    setBudget(value);
                    clearError("budget");
                  }}
                  placeholder="500.00"
                  keyboardType="decimal-pad"
                  editable={!submitting}
                  error={errors.budget}
                  inputStyle={styles.moneyInput}
                />
              </View>
            </Field>

            <View style={styles.row}>
              <View style={styles.flex}>
                <Field label="Start date" error={errors.startDate}>
                  <TextField
                    value={startDate}
                    onChangeText={(value) => {
                      setStartDate(value);
                      clearError("startDate");
                    }}
                    placeholder="YYYY-MM-DD"
                    autoCapitalize="none"
                    editable={!submitting}
                    error={errors.startDate}
                  />
                </Field>
              </View>
              <View style={styles.flex}>
                <Field
                  label="End date"
                  optional
                  error={errors.endDate}
                  hint={endDate ? undefined : "Leave empty for ongoing."}
                >
                  <TextField
                    value={endDate}
                    onChangeText={(value) => {
                      setEndDate(value);
                      clearError("endDate");
                    }}
                    placeholder="YYYY-MM-DD"
                    autoCapitalize="none"
                    editable={!submitting}
                    error={errors.endDate}
                  />
                </Field>
              </View>
            </View>

            <Field label="Description" optional>
              <TextField
                value={description}
                onChangeText={setDescription}
                placeholder="A quick note for the bishopric or ward clerk — the plan, the people, or what the budget covers."
                multiline
                maxLength={280}
                editable={!submitting}
              />
            </Field>

            <Button
              label="Create activity"
              icon="arrow-forward"
              size="lg"
              loading={submitting}
              onPress={() => void handleSubmit()}
            />
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>

      <ModalSheet
        visible={currencyPickerOpen}
        title="Choose currency"
        subtitle="All expenses for this activity use this currency."
        onClose={() => setCurrencyPickerOpen(false)}
      >
        {CURRENCIES.map((option) => {
          const selected = option.code === currency;
          return (
            <Pressable
              key={option.code}
              onPress={() => {
                setCurrency(option.code);
                setCurrencyPickerOpen(false);
                clearError("budget");
              }}
              style={({ pressed }) => [
                styles.currencyOption,
                selected && styles.currencyOptionSelected,
                pressed && styles.pressed,
              ]}
            >
              <View style={styles.currencySymbolBox}>
                <Text style={styles.currencySymbolText}>{option.symbol}</Text>
              </View>
              <View style={styles.selectCopy}>
                <Text style={styles.currencyCode}>{option.code}</Text>
                <Text style={styles.currencyName}>{option.name}</Text>
              </View>
              {selected ? (
                <Ionicons
                  name="checkmark-circle"
                  size={21}
                  color={colors.forest}
                />
              ) : null}
            </Pressable>
          );
        })}
      </ModalSheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  flex: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 36,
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
  title: {
    color: colors.forestDeep,
    fontFamily: fonts.serif,
    fontSize: 27,
    fontWeight: "700",
    letterSpacing: -0.4,
    marginTop: 2,
  },
  intro: {
    color: colors.inkSoft,
    fontSize: 13.5,
    lineHeight: 20,
  },
  formCard: {
    gap: 14,
  },
  selectField: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: colors.paperSoft,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 13,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  pressed: {
    opacity: 0.78,
  },
  selectSymbol: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: colors.forestSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  selectSymbolText: {
    color: colors.forest,
    fontSize: 13,
    fontWeight: "800",
  },
  selectCopy: {
    flex: 1,
    minWidth: 0,
  },
  selectValue: {
    color: colors.ink,
    fontSize: 14,
    fontWeight: "700",
  },
  moneyRow: {
    flexDirection: "row",
    gap: 8,
  },
  moneyPrefix: {
    minWidth: 46,
    paddingHorizontal: 10,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.forestSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  moneyPrefixText: {
    color: colors.forest,
    fontSize: 14,
    fontWeight: "800",
  },
  moneyInput: {
    flex: 1,
  },
  row: {
    flexDirection: "row",
    gap: 10,
  },
  currencyOption: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    padding: 12,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.paper,
  },
  currencyOptionSelected: {
    borderColor: colors.forestMid,
    backgroundColor: colors.forestSoft,
  },
  currencySymbolBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.paperSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  currencySymbolText: {
    color: colors.forestDeep,
    fontSize: 14,
    fontWeight: "800",
  },
  currencyCode: {
    color: colors.ink,
    fontSize: 14,
    fontWeight: "700",
  },
  currencyName: {
    color: colors.inkFaint,
    fontSize: 12,
    fontWeight: "600",
  },
});

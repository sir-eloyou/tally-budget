import type { PropsWithChildren, ReactNode } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import type { IconName } from "@/components/icons";
import { colors, fonts, shadows } from "@/theme";

// ---------- Layout ----------

export function Card({
  children,
  style,
  padded = true,
}: PropsWithChildren<{ style?: StyleProp<ViewStyle>; padded?: boolean }>) {
  return (
    <View style={[styles.card, !padded && styles.cardUnpadded, style]}>
      {children}
    </View>
  );
}

export function Divider() {
  return <View style={styles.divider} />;
}

export function SectionHeading({
  eyebrow,
  title,
  subtitle,
  action,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <View style={styles.sectionHeading}>
      <View style={styles.sectionHeadingText}>
        {eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
        <Text style={styles.sectionTitle}>{title}</Text>
        {subtitle ? <Text style={styles.sectionSubtitle}>{subtitle}</Text> : null}
      </View>
      {action}
    </View>
  );
}

// ---------- Buttons ----------

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "dangerGhost";

export function Button({
  label,
  onPress,
  variant = "primary",
  size = "md",
  icon,
  loading = false,
  disabled = false,
  style,
  compact = false,
}: {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: "sm" | "md" | "lg";
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  compact?: boolean;
}) {
  const isDisabled = disabled || loading;
  const foreground =
    variant === "primary"
      ? "#fffdf5"
      : variant === "danger" || variant === "dangerGhost"
        ? colors.danger
        : colors.forest;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      onPress={onPress}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.button,
        styles[`button_${variant}` as const],
        size === "sm" && styles.buttonSm,
        size === "lg" && styles.buttonLg,
        compact && styles.buttonCompact,
        pressed && !isDisabled && styles.buttonPressed,
        isDisabled && styles.buttonDisabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={foreground} />
      ) : icon ? (
        <Ionicons name={icon} size={size === "sm" ? 15 : 18} color={foreground} />
      ) : null}
      <Text
        style={[
          styles.buttonText,
          { color: foreground },
          size === "sm" && styles.buttonTextSm,
        ]}
        numberOfLines={1}
      >
        {loading ? "Working…" : label}
      </Text>
    </Pressable>
  );
}

export function IconButton({
  icon,
  onPress,
  label,
  tone = "default",
  disabled = false,
}: {
  icon: IconName;
  onPress: () => void;
  label: string;
  tone?: "default" | "danger";
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      disabled={disabled}
      hitSlop={8}
      style={({ pressed }) => [
        styles.iconButton,
        tone === "danger" && styles.iconButtonDanger,
        pressed && styles.buttonPressed,
        disabled && styles.buttonDisabled,
      ]}
    >
      <Ionicons
        name={icon}
        size={20}
        color={tone === "danger" ? colors.danger : colors.inkSoft}
      />
    </Pressable>
  );
}

// ---------- Pills & status ----------

export function Pill({
  label,
  background = colors.forestSoft,
  color = colors.forest,
  icon,
}: {
  label: string;
  background?: string;
  color?: string;
  icon?: IconName;
}) {
  return (
    <View style={[styles.pill, { backgroundColor: background }]}>
      {icon ? <Ionicons name={icon} size={12} color={color} /> : null}
      <Text style={[styles.pillText, { color }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

// ---------- Progress ----------

export function ProgressBar({
  percent,
  over = false,
  large = false,
}: {
  percent: number;
  over?: boolean;
  large?: boolean;
}) {
  const safe = Number.isFinite(percent) ? Math.max(percent, 0) : 0;
  const width = Math.min(safe, 100);
  const warning = !over && safe >= 85;
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel="Budget used"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(width) }}
      style={[styles.progressTrack, large && styles.progressTrackLarge]}
    >
      <View
        style={[
          styles.progressFill,
          { width: `${width}%` },
          warning && styles.progressWarning,
          over && styles.progressOver,
        ]}
      />
    </View>
  );
}

// ---------- Stats ----------

export function StatCard({
  icon,
  label,
  value,
  hint,
  tone = "forest",
  featured = false,
}: {
  icon: IconName;
  label: string;
  value: string;
  hint: string;
  tone?: "forest" | "clay" | "lime";
  featured?: boolean;
}) {
  const iconBackground = featured
    ? "rgba(216, 242, 107, 0.16)"
    : tone === "clay"
      ? colors.claySoft
      : tone === "lime"
        ? colors.limeSoft
        : colors.forestSoft;
  const iconColor = featured
    ? colors.lime
    : tone === "clay"
      ? colors.clayDeep
      : tone === "lime"
        ? colors.limeDeep
        : colors.forest;

  return (
    <View style={[styles.statCard, featured && styles.statFeatured]}>
      <View style={[styles.statIcon, { backgroundColor: iconBackground }]}>
        <Ionicons name={icon} size={20} color={iconColor} />
      </View>
      <View style={styles.statCopy}>
        <Text style={[styles.statLabel, featured && styles.statTextMuted]}>
          {label}
        </Text>
        <Text style={[styles.statValue, featured && styles.statValueFeatured]}>
          {value}
        </Text>
        <Text style={[styles.statHint, featured && styles.statTextMuted]}>
          {hint}
        </Text>
      </View>
    </View>
  );
}

// ---------- States ----------

export function LoadingState({ label = "Loading…" }: { label?: string }) {
  return (
    <View style={styles.stateBox}>
      <ActivityIndicator color={colors.forest} />
      <Text style={styles.stateText}>{label}</Text>
    </View>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <Card style={styles.errorCard}>
      <View style={styles.errorRow}>
        <Ionicons name="cloud-offline-outline" size={20} color={colors.danger} />
        <Text style={styles.errorText}>{message}</Text>
      </View>
      <Button label="Try again" variant="secondary" size="sm" onPress={onRetry} />
    </Card>
  );
}

export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon: IconName;
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <Card style={styles.emptyCard}>
      <View style={styles.emptyIcon}>
        <Ionicons name={icon} size={28} color={colors.forest} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyBody}>{body}</Text>
      {action ? <View style={styles.emptyAction}>{action}</View> : null}
    </Card>
  );
}

export function Banner({
  tone = "info",
  title,
  text,
}: {
  tone?: "info" | "error" | "success" | "warning";
  title?: string;
  text: string;
}) {
  const palette = {
    info: { background: colors.infoSoft, text: colors.info, icon: "information-circle-outline" as IconName },
    error: { background: colors.dangerSoft, text: colors.dangerDeep, icon: "alert-circle-outline" as IconName },
    success: { background: colors.limeSoft, text: "#3f5510", icon: "checkmark-circle-outline" as IconName },
    warning: { background: "#f5ecd2", text: "#7c5c12", icon: "time-outline" as IconName },
  }[tone];

  return (
    <View style={[styles.banner, { backgroundColor: palette.background }]}>
      <Ionicons name={palette.icon} size={17} color={palette.text} />
      <View style={styles.bannerCopy}>
        {title ? (
          <Text style={[styles.bannerTitle, { color: palette.text }]}>{title}</Text>
        ) : null}
        <Text style={[styles.bannerText, { color: palette.text }]}>{text}</Text>
      </View>
    </View>
  );
}

// ---------- Forms ----------

export function Field({
  label,
  optional = false,
  error,
  hint,
  children,
}: {
  label: string;
  optional?: boolean;
  error?: string | null;
  hint?: string | null;
  children: ReactNode;
}) {
  return (
    <View style={styles.field}>
      <View style={styles.fieldLabelRow}>
        <Text style={styles.fieldLabel}>{label}</Text>
        {optional ? <Text style={styles.fieldOptional}>Optional</Text> : null}
      </View>
      {children}
      {error ? (
        <View style={styles.fieldErrorRow}>
          <Ionicons name="alert-circle-outline" size={13} color={colors.danger} />
          <Text style={styles.fieldError}>{error}</Text>
        </View>
      ) : hint ? (
        <Text style={styles.fieldHint}>{hint}</Text>
      ) : null}
    </View>
  );
}

export function TextField({
  label,
  optional,
  error,
  hint,
  style,
  inputStyle,
  ...props
}: TextInputProps & {
  label?: string;
  optional?: boolean;
  error?: string | null;
  hint?: string | null;
  style?: StyleProp<ViewStyle>;
  inputStyle?: TextInputProps["style"];
}) {
  const input = (
    <TextInput
      placeholderTextColor={colors.inkFaint}
      {...props}
      style={[
        styles.input,
        props.multiline && styles.inputMultiline,
        error ? styles.inputError : null,
        inputStyle,
      ]}
    />
  );
  if (!label) return input;
  return (
    <View style={[styles.field, style]}>
      <Field label={label} optional={optional} error={error} hint={hint}>
        {input}
      </Field>
    </View>
  );
}

export function ChoiceChips<T extends string>({
  options,
  value,
  onChange,
  labels,
  disabled = false,
}: {
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
  labels?: Partial<Record<T, string>>;
  disabled?: boolean;
}) {
  return (
    <View style={styles.chips}>
      {options.map((option) => {
        const selected = option === value;
        return (
          <Pressable
            key={option}
            onPress={() => !disabled && onChange(option)}
            accessibilityRole="button"
            accessibilityState={{ selected, disabled }}
            style={({ pressed }) => [
              styles.chip,
              selected && styles.chipSelected,
              pressed && !disabled && styles.buttonPressed,
              disabled && styles.buttonDisabled,
            ]}
          >
            <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
              {labels?.[option] ?? option}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// ---------- Modal sheet ----------

export function ModalSheet({
  visible,
  title,
  subtitle,
  onClose,
  children,
  footer,
}: PropsWithChildren<{
  visible: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  footer?: ReactNode;
}>) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.modalRoot}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <Pressable style={styles.modalBackdrop} onPress={onClose} />
        <SafeAreaView style={styles.modalSheet} edges={["bottom"]}>
          <View style={styles.modalHandle} />
          <View style={styles.modalHeader}>
            <View style={styles.modalHeaderText}>
              <Text style={styles.modalTitle}>{title}</Text>
              {subtitle ? <Text style={styles.modalSubtitle}>{subtitle}</Text> : null}
            </View>
            <IconButton icon="close" label="Close" onPress={onClose} />
          </View>
          <ScrollView
            style={styles.modalScroll}
            contentContainerStyle={styles.modalContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>
          {footer ? <View style={styles.modalFooter}>{footer}</View> : null}
        </SafeAreaView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ---------- Confirm modal ----------

export function ConfirmModal({
  visible,
  title,
  message,
  confirmLabel,
  tone = "primary",
  busy = false,
  onConfirm,
  onClose,
}: {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  tone?: "primary" | "danger";
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <ModalSheet
      visible={visible}
      title={title}
      onClose={() => {
        if (!busy) onClose();
      }}
      footer={
        <>
          <Button
            label="Cancel"
            variant="ghost"
            style={styles.footerButton}
            disabled={busy}
            onPress={onClose}
          />
          <Button
            label={confirmLabel}
            variant={tone === "danger" ? "danger" : "primary"}
            style={styles.footerButton}
            loading={busy}
            onPress={onConfirm}
          />
        </>
      }
    >
      <Text style={styles.confirmText}>{message}</Text>
    </ModalSheet>
  );
}

// ---------- Typography helpers ----------

export function Eyebrow({ children }: PropsWithChildren) {
  return <Text style={styles.eyebrow}>{children}</Text>;
}

export const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.paper,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 18,
    ...shadows.soft,
  },
  cardUnpadded: {
    padding: 0,
  },
  divider: {
    height: 1,
    backgroundColor: colors.line,
    marginVertical: 12,
  },
  sectionHeading: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 14,
  },
  sectionHeadingText: {
    flex: 1,
    gap: 4,
  },
  eyebrow: {
    color: colors.forestMid,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.6,
    textTransform: "uppercase",
  },
  sectionTitle: {
    color: colors.forestDeep,
    fontFamily: fonts.serif,
    fontSize: 24,
    fontWeight: "700",
    letterSpacing: -0.3,
  },
  sectionSubtitle: {
    color: colors.inkSoft,
    fontSize: 13,
    lineHeight: 19,
  },
  button: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    minHeight: 48,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "transparent",
  },
  buttonSm: {
    minHeight: 38,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },
  buttonLg: {
    minHeight: 52,
    paddingHorizontal: 22,
  },
  buttonCompact: {
    alignSelf: "flex-start",
  },
  button_primary: {
    backgroundColor: colors.forest,
  },
  button_secondary: {
    backgroundColor: colors.paper,
    borderColor: colors.lineStrong,
  },
  button_ghost: {
    backgroundColor: "transparent",
  },
  button_danger: {
    backgroundColor: colors.danger,
  },
  button_dangerGhost: {
    backgroundColor: colors.dangerSoft,
    borderColor: "rgba(178, 58, 44, 0.25)",
  },
  buttonPressed: {
    opacity: 0.78,
  },
  buttonDisabled: {
    opacity: 0.55,
  },
  buttonText: {
    fontSize: 14,
    fontWeight: "800",
    letterSpacing: 0.1,
  },
  buttonTextSm: {
    fontSize: 12.5,
  },
  iconButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.paperSoft,
    borderWidth: 1,
    borderColor: colors.line,
  },
  iconButtonDanger: {
    backgroundColor: colors.dangerSoft,
    borderColor: "rgba(178, 58, 44, 0.2)",
  },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  pillText: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.2,
  },
  progressTrack: {
    height: 8,
    borderRadius: 999,
    backgroundColor: "rgba(23, 77, 58, 0.11)",
    overflow: "hidden",
  },
  progressTrackLarge: {
    height: 15,
  },
  progressFill: {
    height: "100%",
    borderRadius: 999,
    backgroundColor: colors.forestMid,
  },
  progressWarning: {
    backgroundColor: "#c9972f",
  },
  progressOver: {
    backgroundColor: colors.clay,
  },
  statCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.paper,
    ...shadows.soft,
  },
  statFeatured: {
    backgroundColor: colors.forest,
    borderColor: colors.forestDeep,
  },
  statIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  statCopy: {
    flex: 1,
    gap: 2,
    minWidth: 0,
  },
  statLabel: {
    color: colors.inkFaint,
    fontSize: 9.5,
    fontWeight: "800",
    letterSpacing: 1.1,
    textTransform: "uppercase",
  },
  statValue: {
    color: colors.forestDeep,
    fontFamily: fonts.serif,
    fontSize: 21,
    fontWeight: "700",
    letterSpacing: -0.3,
  },
  statValueFeatured: {
    color: "#fffdf6",
  },
  statHint: {
    color: colors.inkSoft,
    fontSize: 11.5,
    fontWeight: "600",
    lineHeight: 16,
  },
  statTextMuted: {
    color: "rgba(243, 239, 229, 0.72)",
  },
  stateBox: {
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingVertical: 44,
  },
  stateText: {
    color: colors.inkSoft,
    fontSize: 13,
    fontWeight: "600",
  },
  errorCard: {
    gap: 12,
    backgroundColor: colors.dangerSoft,
    borderColor: "rgba(178, 58, 44, 0.22)",
  },
  errorRow: {
    flexDirection: "row",
    gap: 10,
    alignItems: "flex-start",
  },
  errorText: {
    flex: 1,
    color: colors.dangerDeep,
    fontSize: 13,
    lineHeight: 19,
    fontWeight: "600",
  },
  emptyCard: {
    alignItems: "center",
    paddingVertical: 28,
    paddingHorizontal: 22,
    gap: 8,
  },
  emptyIcon: {
    width: 58,
    height: 58,
    borderRadius: 19,
    backgroundColor: colors.forestSoft,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  emptyTitle: {
    color: colors.forestDeep,
    fontFamily: fonts.serif,
    fontSize: 21,
    fontWeight: "700",
    textAlign: "center",
  },
  emptyBody: {
    color: colors.inkSoft,
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: "center",
  },
  emptyAction: {
    marginTop: 8,
    alignItems: "center",
  },
  banner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 9,
    padding: 12,
    borderRadius: 14,
  },
  bannerCopy: {
    flex: 1,
    gap: 2,
  },
  bannerTitle: {
    fontSize: 12.5,
    fontWeight: "800",
  },
  bannerText: {
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: "600",
  },
  field: {
    gap: 6,
  },
  fieldLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  fieldLabel: {
    color: colors.ink,
    fontSize: 13,
    fontWeight: "700",
  },
  fieldOptional: {
    color: colors.inkFaint,
    fontSize: 11,
    fontWeight: "600",
  },
  fieldErrorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  fieldError: {
    color: colors.danger,
    fontSize: 11.5,
    fontWeight: "600",
    flex: 1,
  },
  fieldHint: {
    color: colors.inkFaint,
    fontSize: 11.5,
    lineHeight: 16,
  },
  input: {
    backgroundColor: colors.paperSoft,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 13,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: colors.ink,
  },
  inputMultiline: {
    minHeight: 88,
    textAlignVertical: "top",
  },
  inputError: {
    borderColor: "rgba(178, 58, 44, 0.45)",
    backgroundColor: "#fffaf8",
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.paper,
  },
  chipSelected: {
    backgroundColor: colors.forest,
    borderColor: colors.forest,
  },
  chipText: {
    color: colors.inkSoft,
    fontSize: 12,
    fontWeight: "700",
  },
  chipTextSelected: {
    color: colors.lime,
  },
  modalRoot: {
    flex: 1,
    justifyContent: "flex-end",
  },
  modalBackdrop: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(13, 35, 27, 0.45)",
  },
  modalSheet: {
    maxHeight: "92%",
    backgroundColor: colors.bg,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderTopWidth: 1,
    borderColor: colors.line,
    overflow: "hidden",
  },
  modalHandle: {
    alignSelf: "center",
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.lineStrong,
    marginTop: 10,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 10,
  },
  modalHeaderText: {
    flex: 1,
    gap: 3,
  },
  modalTitle: {
    color: colors.forestDeep,
    fontFamily: fonts.serif,
    fontSize: 23,
    fontWeight: "700",
  },
  modalSubtitle: {
    color: colors.inkSoft,
    fontSize: 13,
    lineHeight: 18,
  },
  modalScroll: {
    flexGrow: 0,
  },
  modalContent: {
    paddingHorizontal: 20,
    paddingBottom: 24,
    gap: 14,
  },
  modalFooter: {
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 12,
    borderTopWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.paper,
  },
  footerButton: {
    flex: 1,
  },
  confirmText: {
    color: colors.inkSoft,
    fontSize: 14,
    lineHeight: 21,
  },
});

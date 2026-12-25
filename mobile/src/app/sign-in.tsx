import { useEffect, useState, type FormEvent } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "@/ctx";
import { API_BASE_URL, ApiError, fetchBootstrap, type BootstrapInfo } from "@/lib/api";
import { colors, fonts, shadows } from "@/theme";

export default function SignInScreen() {
  const { signIn, bootError, retryRestore } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [bootstrap, setBootstrap] = useState<BootstrapInfo | null>(null);
  const [focusedField, setFocusedField] = useState<"email" | "password" | null>(
    null,
  );
  const [bootstrapAttempt, setBootstrapAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    fetchBootstrap()
      .then((info) => {
        if (active) setBootstrap(info);
      })
      .catch(() => {
        if (active) setBootstrap(null);
      });
    return () => {
      active = false;
    };
  }, [bootstrapAttempt]);

  async function handleSubmit(event?: FormEvent) {
    event?.preventDefault();
    if (submitting) return;
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }

    setSubmitting(true);
    setError(null);
    setNeedsConfirmation(false);
    try {
      await signIn(email, password);
    } catch (caught) {
      setNeedsConfirmation(
        caught instanceof ApiError && caught.code === "email_unverified",
      );
      setError(
        caught instanceof Error
          ? caught.message
          : "Could not sign in. Please try again.",
      );
      setSubmitting(false);
    }
  }

  async function handleRetryBoot() {
    await retryRestore();
    setBootstrapAttempt((attempt) => attempt + 1);
  }

  const showBootError = Boolean(bootError);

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
          <View style={styles.brand}>
            <View style={styles.monogram}>
              <Text style={styles.monogramText}>TB</Text>
            </View>
            <View style={styles.brandText}>
              <Text style={styles.eyebrow}>PROTECT CHURCH FUNDS</Text>
              <Text style={styles.title}>Tally Budget</Text>
            </View>
          </View>

          <Text style={styles.tagline}>
            Ward activity budgets, kept in order.
          </Text>

          <View style={styles.card}>
            <Text style={styles.cardHeading}>Sign in</Text>
            <Text style={styles.cardIntro}>
              Use the same account as the ward website.
            </Text>

            {bootstrap?.needsSetup ? (
              <View style={styles.infoBox}>
                <Text style={styles.infoTitle}>No ward set up yet</Text>
                <Text style={styles.infoText}>
                  Create the first ward and a bishopric or clerk account on the
                  web setup page before signing in here.
                </Text>
              </View>
            ) : null}

            {showBootError ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{bootError}</Text>
                <Pressable onPress={handleRetryBoot} style={styles.retryButton}>
                  <Text style={styles.retryText}>Try again</Text>
                </Pressable>
              </View>
            ) : null}

            {error ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
                {needsConfirmation ? (
                  <Text style={styles.errorHint}>
                    Open the confirmation link from your email, or reset your
                    password on the website to confirm the address.
                  </Text>
                ) : null}
              </View>
            ) : null}

            <View style={styles.field}>
              <Text style={styles.label}>Email</Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                placeholderTextColor={colors.inkFaint}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                keyboardType="email-address"
                textContentType="emailAddress"
                editable={!submitting}
                returnKeyType="next"
                onFocus={() => setFocusedField("email")}
                onBlur={() => setFocusedField(null)}
                style={[
                  styles.input,
                  focusedField === "email" && styles.inputFocused,
                ]}
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Password</Text>
              <View style={styles.passwordWrap}>
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Your password"
                  placeholderTextColor={colors.inkFaint}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="password"
                  textContentType="password"
                  editable={!submitting}
                  returnKeyType="go"
                  onSubmitEditing={() => void handleSubmit()}
                  onFocus={() => setFocusedField("password")}
                  onBlur={() => setFocusedField(null)}
                  style={[
                    styles.input,
                    styles.passwordInput,
                    focusedField === "password" && styles.inputFocused,
                  ]}
                />
                <Pressable
                  onPress={() => setShowPassword((value) => !value)}
                  accessibilityRole="button"
                  accessibilityLabel={
                    showPassword ? "Hide password" : "Show password"
                  }
                  hitSlop={8}
                  style={styles.passwordToggle}
                >
                  <Ionicons
                    name={showPassword ? "eye-off-outline" : "eye-outline"}
                    size={20}
                    color={colors.inkFaint}
                  />
                </Pressable>
              </View>
            </View>

            <Pressable
              onPress={() => void handleSubmit()}
              disabled={submitting}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.button,
                pressed && styles.buttonPressed,
                submitting && styles.buttonDisabled,
              ]}
            >
              {submitting ? (
                <ActivityIndicator color={colors.lime} />
              ) : (
                <Text style={styles.buttonText}>Sign in</Text>
              )}
            </Pressable>
          </View>

          <View style={styles.footer}>
            <View style={styles.statusRow}>
              <View
                style={[
                  styles.statusDot,
                  bootstrap ? styles.statusDotOnline : styles.statusDotOffline,
                ]}
              />
              <Text style={styles.statusText}>
                {bootstrap ? "Server connected" : "Server status unknown"}
              </Text>
            </View>
            <Text style={styles.footerText}>API: {API_BASE_URL}</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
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
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 22,
    paddingVertical: 32,
  },
  brand: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  monogram: {
    width: 48,
    height: 48,
    borderRadius: 15,
    backgroundColor: colors.forest,
    alignItems: "center",
    justifyContent: "center",
  },
  monogramText: {
    color: colors.lime,
    fontSize: 19,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  brandText: {
    flex: 1,
  },
  eyebrow: {
    color: colors.forestMid,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.6,
    marginBottom: 2,
  },
  title: {
    color: colors.forestDeep,
    fontFamily: fonts.serif,
    fontSize: 30,
    fontWeight: "700",
    letterSpacing: -0.5,
  },
  tagline: {
    color: colors.inkSoft,
    fontSize: 15,
    lineHeight: 22,
    marginTop: 12,
    marginBottom: 24,
  },
  card: {
    backgroundColor: colors.paper,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 20,
    gap: 14,
    ...shadows.card,
  },
  cardHeading: {
    color: colors.forestDeep,
    fontFamily: fonts.serif,
    fontSize: 24,
    fontWeight: "700",
  },
  cardIntro: {
    color: colors.inkSoft,
    fontSize: 14,
    lineHeight: 20,
    marginTop: -8,
    marginBottom: 2,
  },
  infoBox: {
    backgroundColor: colors.forestSoft,
    borderRadius: 14,
    padding: 12,
    gap: 4,
  },
  infoTitle: {
    color: colors.forestDeep,
    fontSize: 13,
    fontWeight: "700",
  },
  infoText: {
    color: colors.inkSoft,
    fontSize: 13,
    lineHeight: 19,
  },
  errorBox: {
    backgroundColor: colors.dangerSoft,
    borderRadius: 14,
    padding: 12,
    gap: 6,
  },
  errorText: {
    color: colors.danger,
    fontSize: 13,
    lineHeight: 19,
    fontWeight: "600",
  },
  errorHint: {
    color: colors.inkSoft,
    fontSize: 12,
    lineHeight: 18,
  },
  retryButton: {
    alignSelf: "flex-start",
    paddingVertical: 4,
  },
  retryText: {
    color: colors.danger,
    fontSize: 13,
    fontWeight: "700",
    textDecorationLine: "underline",
  },
  field: {
    gap: 6,
  },
  label: {
    color: colors.ink,
    fontSize: 13,
    fontWeight: "700",
  },
  input: {
    backgroundColor: colors.paperSoft,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 13,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 16,
    color: colors.ink,
  },
  inputFocused: {
    borderColor: colors.forestMid,
    backgroundColor: colors.white,
  },
  passwordWrap: {
    position: "relative",
  },
  passwordInput: {
    paddingRight: 46,
  },
  passwordToggle: {
    position: "absolute",
    right: 10,
    top: 0,
    bottom: 0,
    width: 34,
    alignItems: "center",
    justifyContent: "center",
  },
  button: {
    backgroundColor: colors.forest,
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
    minHeight: 52,
  },
  buttonPressed: {
    backgroundColor: colors.forestMid,
  },
  buttonDisabled: {
    opacity: 0.75,
  },
  buttonText: {
    color: colors.lime,
    fontSize: 16,
    fontWeight: "800",
    letterSpacing: 0.2,
  },
  footer: {
    marginTop: 20,
    alignItems: "center",
    gap: 6,
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  statusDotOnline: {
    backgroundColor: colors.forestMid,
  },
  statusDotOffline: {
    backgroundColor: colors.inkFaint,
  },
  statusText: {
    color: colors.inkSoft,
    fontSize: 11.5,
    fontWeight: "700",
  },
  footerText: {
    color: colors.inkFaint,
    fontSize: 10.5,
    textAlign: "center",
  },
});

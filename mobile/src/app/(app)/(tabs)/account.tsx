import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "@/ctx";
import type { Capabilities } from "@/lib/api";
import { ROLE_LABELS } from "@/lib/types";
import { colors, fonts } from "@/theme";
import { Banner, Card, Divider, Pill } from "@/components/ui";

const CAPABILITY_LABELS: Record<keyof Capabilities, string> = {
  isLeadership: "Lead the ward budget",
  canViewFinancials: "See budgets and expenses",
  canManageTeam: "Manage the team",
  canSetAllocations: "Set budget allocations",
  canApproveActivity: "Approve activity budgets",
  canCloseActivity: "Close activities",
  canReviewExpenses: "Verify expenses",
};

export default function AccountScreen() {
  const { session, signOut, refreshSession } = useAuth();
  const [signingOut, setSigningOut] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!session) return null;

  const { user, ward, capabilities, expiresAt } = session;
  const enabledCapabilities = (
    Object.keys(CAPABILITY_LABELS) as (keyof Capabilities)[]
  ).filter((key) => capabilities[key]);

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      setSigningOut(false);
    }
  }

  async function handleRefresh() {
    if (refreshing) return;
    setRefreshing(true);
    setError(null);
    setNotice(null);
    try {
      await refreshSession();
      setNotice("Account details are up to date.");
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Could not refresh your account.",
      );
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <View style={styles.monogram}>
            <Text style={styles.monogramText}>
              {user.name
                .split(/\s+/)
                .filter(Boolean)
                .slice(0, 2)
                .map((part) => part[0]?.toUpperCase())
                .join("") || "TB"}
            </Text>
          </View>
          <View style={styles.headerText}>
            <Text style={styles.eyebrow}>Account</Text>
            <Text style={styles.title}>{user.name}</Text>
          </View>
        </View>

        {error ? <Banner tone="error" text={error} /> : null}
        {notice ? <Banner tone="success" text={notice} /> : null}

        <Card style={styles.profileCard}>
          <View style={styles.badgeRow}>
            <Pill
              label={ROLE_LABELS[user.role] ?? user.role}
              background={colors.forest}
              color={colors.lime}
            />
            {user.organization ? (
              <Pill
                label={user.organization}
                background={colors.limeSoft}
                color={colors.limeDeep}
              />
            ) : null}
            {!user.active ? (
              <Pill
                label="Inactive"
                background={colors.dangerSoft}
                color={colors.danger}
              />
            ) : null}
          </View>
          <View style={styles.infoRow}>
            <Ionicons name="mail-outline" size={16} color={colors.inkFaint} />
            <View style={styles.infoCopy}>
              <Text style={styles.infoLabel}>Email</Text>
              <Text style={styles.infoValue}>{user.email}</Text>
            </View>
          </View>
          <Divider />
          <View style={styles.infoRow}>
            <Ionicons
              name="business-outline"
              size={16}
              color={colors.inkFaint}
            />
            <View style={styles.infoCopy}>
              <Text style={styles.infoLabel}>Ward</Text>
              <Text style={styles.infoValue}>{ward?.name ?? "Your ward"}</Text>
            </View>
          </View>
          <Divider />
          <View style={styles.infoRow}>
            <Ionicons
              name="cash-outline"
              size={16}
              color={colors.inkFaint}
            />
            <View style={styles.infoCopy}>
              <Text style={styles.infoLabel}>Ward currency</Text>
              <Text style={styles.infoValue}>{ward?.currency ?? "—"}</Text>
            </View>
          </View>
        </Card>

        <Card style={styles.capCard}>
          <Text style={styles.capTitle}>What this account can do</Text>
          {enabledCapabilities.length > 0 ? (
            <View style={styles.capList}>
              {enabledCapabilities.map((key) => (
                <View key={key} style={styles.capRow}>
                  <View style={styles.capDot} />
                  <Text style={styles.capText}>{CAPABILITY_LABELS[key]}</Text>
                </View>
              ))}
            </View>
          ) : (
            <Text style={styles.muted}>
              This account can sign in and view ward activities.
            </Text>
          )}
        </Card>

        <Card style={styles.sessionCard}>
          <View style={styles.sessionRow}>
            <View style={styles.sessionCopy}>
              <Text style={styles.sessionLabel}>Signed in on this device</Text>
              <Text style={styles.sessionValue}>
                Session expires{" "}
                {new Date(expiresAt).toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </Text>
            </View>
            <Pressable
              onPress={() => void handleRefresh()}
              disabled={refreshing}
              accessibilityRole="button"
              accessibilityLabel="Refresh account details"
              style={({ pressed }) => [
                styles.refreshButton,
                pressed && styles.pressed,
                refreshing && styles.disabled,
              ]}
            >
              {refreshing ? (
                <ActivityIndicator size="small" color={colors.forest} />
              ) : (
                <Ionicons
                  name="refresh"
                  size={18}
                  color={colors.forest}
                />
              )}
            </Pressable>
          </View>
        </Card>

        <Pressable
          onPress={() => void handleSignOut()}
          disabled={signingOut}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.signOutButton,
            pressed && styles.pressed,
            signingOut && styles.disabled,
          ]}
        >
          {signingOut ? (
            <ActivityIndicator color={colors.danger} />
          ) : (
            <>
              <Ionicons
                name="log-out-outline"
                size={18}
                color={colors.danger}
              />
              <Text style={styles.signOutText}>Sign out</Text>
            </>
          )}
        </Pressable>

        <Text style={styles.footer}>
          Tally Budget · Ward activity budgets, kept in order.
        </Text>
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
    paddingTop: 16,
    paddingBottom: 36,
    gap: 14,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 2,
  },
  monogram: {
    width: 52,
    height: 52,
    borderRadius: 17,
    backgroundColor: colors.forest,
    alignItems: "center",
    justifyContent: "center",
  },
  monogramText: {
    color: colors.lime,
    fontSize: 18,
    fontWeight: "800",
    letterSpacing: 0.4,
  },
  headerText: {
    flex: 1,
    gap: 2,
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
    fontSize: 27,
    fontWeight: "700",
    letterSpacing: -0.4,
  },
  profileCard: {
    gap: 2,
  },
  badgeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
    marginBottom: 12,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    paddingVertical: 4,
  },
  infoCopy: {
    flex: 1,
    gap: 1,
  },
  infoLabel: {
    color: colors.inkFaint,
    fontSize: 9.5,
    fontWeight: "800",
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  infoValue: {
    color: colors.ink,
    fontSize: 14.5,
    fontWeight: "600",
  },
  capCard: {
    gap: 10,
  },
  capTitle: {
    color: colors.forestDeep,
    fontFamily: fonts.serif,
    fontSize: 20,
    fontWeight: "700",
  },
  capList: {
    gap: 9,
  },
  capRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  capDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.forestMid,
  },
  capText: {
    color: colors.ink,
    fontSize: 13.5,
    flex: 1,
  },
  muted: {
    color: colors.inkSoft,
    fontSize: 13.5,
    lineHeight: 20,
  },
  sessionCard: {
    padding: 14,
  },
  sessionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  sessionCopy: {
    flex: 1,
    gap: 2,
  },
  sessionLabel: {
    color: colors.ink,
    fontSize: 13,
    fontWeight: "700",
  },
  sessionValue: {
    color: colors.inkFaint,
    fontSize: 11.5,
    fontWeight: "600",
  },
  refreshButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.forestSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  signOutButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    marginTop: 4,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(178, 58, 44, 0.3)",
    backgroundColor: colors.dangerSoft,
    paddingVertical: 14,
    minHeight: 50,
  },
  signOutText: {
    color: colors.danger,
    fontSize: 15,
    fontWeight: "800",
  },
  pressed: {
    opacity: 0.78,
  },
  disabled: {
    opacity: 0.6,
  },
  footer: {
    color: colors.inkFaint,
    fontSize: 11,
    textAlign: "center",
    marginTop: 4,
  },
});

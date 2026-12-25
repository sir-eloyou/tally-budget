import { useCallback, useState } from "react";
import {
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/ctx";
import {
  API_BASE_URL,
  ApiError,
  createInvite,
  fetchInvites,
  fetchUsers,
  revokeInvite,
  updateUser,
  type InviteCreated,
  type MobileUser,
  type PendingInvite,
} from "@/lib/api";
import { useApiQuery } from "@/lib/useApiQuery";
import {
  ROLE_HINTS,
  ROLE_LABELS,
  ROLES,
  ORGANIZATIONS,
  type Organization,
  type Role,
} from "@/lib/types";
import { colors, fonts } from "@/theme";
import {
  Banner,
  Button,
  Card,
  ChoiceChips,
  ConfirmModal,
  ErrorState,
  Field,
  LoadingState,
  ModalSheet,
  Pill,
  SectionHeading,
  TextField,
} from "@/components/ui";

const WEB_BASE_URL = (
  process.env.EXPO_PUBLIC_WEB_URL?.trim() || API_BASE_URL
).replace(/\/+$/, "");

interface TeamData {
  users: MobileUser[];
  invites: PendingInvite[];
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function TeamScreen() {
  const { session } = useAuth();
  const token = session?.token ?? "";
  const canManage = session?.capabilities.canManageTeam ?? false;

  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("member");
  const [organization, setOrganization] = useState<Organization>("Relief Society");
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [createdInvite, setCreatedInvite] = useState<InviteCreated | null>(
    null,
  );
  const [editingUser, setEditingUser] = useState<MobileUser | null>(null);
  const [editRole, setEditRole] = useState<Role>("member");
  const [editOrganization, setEditOrganization] =
    useState<Organization>("Relief Society");
  const [editActive, setEditActive] = useState(true);
  const [editError, setEditError] = useState<string | null>(null);
  const [savingUser, setSavingUser] = useState(false);
  const [revokeTarget, setRevokeTarget] = useState<PendingInvite | null>(null);
  const [revoking, setRevoking] = useState(false);

  const load = useCallback(
    async (signal: AbortSignal): Promise<TeamData> => {
      const [usersResult, invitesResult] = await Promise.all([
        fetchUsers(token),
        fetchInvites(token),
      ]);
      void signal;
      return {
        users: usersResult.users,
        invites: invitesResult.invites,
      };
    },
    [token],
  );
  const { data, loading, refreshing, error, refresh, reload } =
    useApiQuery<TeamData>(token && canManage ? load : null);

  if (!session) return null;

  if (!canManage) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <View style={styles.denied}>
          <Banner
            tone="info"
            title="Team management is restricted"
            text="Only the bishopric and ward clerk can view or manage ward accounts and invitations."
          />
        </View>
      </SafeAreaView>
    );
  }

  function openInviteModal() {
    setEmail("");
    setRole("member");
    setOrganization("Relief Society");
    setInviteError(null);
    setCreatedInvite(null);
    setInviteOpen(true);
  }

  async function handleCreateInvite() {
    if (creating) return;
    const cleanEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setInviteError("Enter a valid email address.");
      return;
    }
    setCreating(true);
    setInviteError(null);
    try {
      const result = await createInvite(token, {
        email: cleanEmail,
        role,
        organization: role === "leader" ? organization : undefined,
      });
      setCreatedInvite(result.invite);
      reload();
    } catch (caught) {
      setInviteError(
        caught instanceof ApiError
          ? caught.message
          : "Could not create the invitation. Please try again.",
      );
    } finally {
      setCreating(false);
    }
  }

  async function handleShareInvite(link: string, forEmail: string) {
    try {
      await Share.share({
        message: `You're invited to join the ward's Tally Budget account as ${forEmail}. Accept here: ${link}`,
      });
    } catch {
      // The link remains visible and selectable in the sheet.
    }
  }

  async function confirmRevoke() {
    if (!revokeTarget || revoking) return;
    setRevoking(true);
    setActionError(null);
    try {
      await revokeInvite(token, revokeTarget.id);
      setRevokeTarget(null);
      setNotice("Invitation revoked.");
      reload();
    } catch (caught) {
      setActionError(
        caught instanceof ApiError
          ? caught.message
          : "Could not revoke the invitation. Please try again.",
      );
      setRevokeTarget(null);
    } finally {
      setRevoking(false);
    }
  }

  function openUserEditor(user: MobileUser) {
    setEditingUser(user);
    setEditRole(user.role);
    setEditOrganization(
      (user.organization as Organization | null) ?? "Relief Society",
    );
    setEditActive(user.active);
    setEditError(null);
  }

  async function handleSaveUser() {
    if (!editingUser || savingUser) return;
    setSavingUser(true);
    setEditError(null);
    try {
      await updateUser(token, editingUser.id, {
        role: editRole,
        organization: editRole === "leader" ? editOrganization : null,
        active: editActive,
      });
      setEditingUser(null);
      setNotice(`Updated ${editingUser.name}.`);
      reload();
    } catch (caught) {
      setEditError(
        caught instanceof ApiError
          ? caught.message
          : "Could not update the account. Please try again.",
      );
    } finally {
      setSavingUser(false);
    }
  }

  const inviteLink = createdInvite
    ? `${WEB_BASE_URL}/invite/${createdInvite.token}`
    : "";
  const selfEditing = editingUser?.id === session.user.id;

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
            {session.ward?.name ?? "Your ward"} · accounts & roles
          </Text>
          <Text style={styles.title}>Who keeps the ward books</Text>
          <Text style={styles.intro}>
            Invite the bishopric, ward clerks, auxiliary leaders, and ward
            members. Each role sees a different part of the budget — members
            never see financial details.
          </Text>
        </View>

        {loading && !data ? (
          <LoadingState label="Loading ward team…" />
        ) : error && !data ? (
          <ErrorState message={error} onRetry={reload} />
        ) : data ? (
          <>
            {actionError ? <Banner tone="error" text={actionError} /> : null}
            {notice ? <Banner tone="success" text={notice} /> : null}
            {error ? <Banner tone="error" text={error} /> : null}

            <Button
              label="Invite someone"
              icon="person-add-outline"
              onPress={openInviteModal}
            />

            <View>
              <SectionHeading
                eyebrow="Pending"
                title="Invitations"
                subtitle={
                  data.invites.length === 0
                    ? "No invitations are waiting to be accepted."
                    : `${data.invites.length} ${data.invites.length === 1 ? "invitation is" : "invitations are"} waiting to be accepted.`
                }
              />
              {data.invites.length === 0 ? (
                <Card style={styles.emptyInvites}>
                  <Text style={styles.emptyInvitesText}>
                    Invite links expire after 7 days and work only once.
                  </Text>
                </Card>
              ) : (
                <View style={styles.list}>
                  {data.invites.map((invite) => (
                    <Card key={invite.id} style={styles.inviteCard}>
                      <View style={styles.inviteCopy}>
                        <Text style={styles.inviteEmail}>{invite.email}</Text>
                        <Text style={styles.inviteMeta}>
                          {ROLE_LABELS[invite.role]}
                          {invite.organization ? ` · ${invite.organization}` : ""}{" "}
                          · expires{" "}
                          {new Date(invite.expiresAt).toLocaleDateString(
                            "en-US",
                            { month: "short", day: "numeric" },
                          )}
                        </Text>
                      </View>
                      <Button
                        label="Revoke"
                        variant="dangerGhost"
                        size="sm"
                        onPress={() => setRevokeTarget(invite)}
                      />
                    </Card>
                  ))}
                </View>
              )}
            </View>

            <View>
              <SectionHeading
                eyebrow="Accounts"
                title="Ward accounts & roles"
                subtitle="Change a role, move a leader to another auxiliary, or deactivate an account."
              />
              <View style={styles.list}>
                {data.users.map((user) => (
                  <Card key={user.id} style={styles.userCard}>
                    <View style={styles.userTop}>
                      <View
                        style={[
                          styles.avatar,
                          !user.active && styles.avatarInactive,
                        ]}
                      >
                        <Text style={styles.avatarText}>
                          {initials(user.name)}
                        </Text>
                      </View>
                      <View style={styles.userCopy}>
                        <View style={styles.userNameRow}>
                          <Text style={styles.userName}>{user.name}</Text>
                          {user.id === session.user.id ? (
                            <Pill
                              label="You"
                              background={colors.limeSoft}
                              color={colors.limeDeep}
                            />
                          ) : null}
                          {!user.active ? (
                            <Pill
                              label="Deactivated"
                              background={colors.bgDeep}
                              color={colors.inkSoft}
                            />
                          ) : null}
                        </View>
                        <Text style={styles.userEmail}>{user.email}</Text>
                        <Text style={styles.userRole}>
                          {ROLE_LABELS[user.role]}
                          {user.organization ? ` · ${user.organization}` : ""}
                        </Text>
                      </View>
                      <Button
                        label="Edit"
                        variant="secondary"
                        size="sm"
                        icon="create-outline"
                        onPress={() => openUserEditor(user)}
                      />
                    </View>
                  </Card>
                ))}
              </View>
            </View>
          </>
        ) : null}
      </ScrollView>

      <ModalSheet
        visible={inviteOpen}
        title={createdInvite ? "Invitation ready" : "Invite someone"}
        subtitle={
          createdInvite
            ? `Share this one-time link with ${createdInvite.email}.`
            : "Create a one-time invitation link, then share it with the person. Links expire after 7 days."
        }
        onClose={() => {
          if (!creating) {
            setInviteOpen(false);
            setCreatedInvite(null);
          }
        }}
        footer={
          createdInvite ? (
            <Button
              label="Done"
              style={styles.modalButton}
              onPress={() => {
                setInviteOpen(false);
                setCreatedInvite(null);
              }}
            />
          ) : (
            <>
              <Button
                label="Cancel"
                variant="ghost"
                style={styles.modalButton}
                disabled={creating}
                onPress={() => setInviteOpen(false)}
              />
              <Button
                label="Create link"
                icon="link-outline"
                style={styles.modalButton}
                loading={creating}
                onPress={() => void handleCreateInvite()}
              />
            </>
          )
        }
      >
        {createdInvite ? (
          <>
            <Banner
              tone="success"
              text={`Invitation created for ${createdInvite.email} as ${ROLE_LABELS[createdInvite.role]}${createdInvite.organization ? ` · ${createdInvite.organization}` : ""}.`}
            />
            <Card style={styles.linkCard}>
              <Text style={styles.linkLabel}>One-time invitation link</Text>
              <Text selectable style={styles.linkText}>
                {inviteLink}
              </Text>
            </Card>
            <Button
              label="Share link"
              icon="share-outline"
              variant="secondary"
              onPress={() =>
                void handleShareInvite(inviteLink, createdInvite.email)
              }
            />
            <Text style={styles.inviteHint}>
              The link only works once and expires on{" "}
              {new Date(createdInvite.expiresAt).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric",
              })}
              .
            </Text>
          </>
        ) : (
          <>
            {inviteError ? <Banner tone="error" text={inviteError} /> : null}
            <Field label="Email">
              <TextField
                value={email}
                onChangeText={(value) => {
                  setEmail(value);
                  if (inviteError) setInviteError(null);
                }}
                placeholder="name@ward.org"
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                editable={!creating}
              />
            </Field>
            <Field label="Role" hint={ROLE_HINTS[role]}>
              <ChoiceChips
                options={ROLES}
                value={role}
                onChange={(value) => {
                  setRole(value);
                  if (inviteError) setInviteError(null);
                }}
                labels={ROLE_LABELS}
                disabled={creating}
              />
            </Field>
            {role === "leader" ? (
              <Field label="Auxiliary or group">
                <ChoiceChips
                  options={ORGANIZATIONS}
                  value={organization}
                  onChange={setOrganization}
                  disabled={creating}
                />
              </Field>
            ) : null}
          </>
        )}
      </ModalSheet>

      <ModalSheet
        visible={editingUser !== null}
        title={editingUser ? `Edit ${editingUser.name}` : "Edit account"}
        subtitle={editingUser?.email}
        onClose={() => {
          if (!savingUser) setEditingUser(null);
        }}
        footer={
          <>
            <Button
              label="Cancel"
              variant="ghost"
              style={styles.modalButton}
              disabled={savingUser}
              onPress={() => setEditingUser(null)}
            />
            <Button
              label="Save changes"
              icon="save-outline"
              style={styles.modalButton}
              loading={savingUser}
              onPress={() => void handleSaveUser()}
            />
          </>
        }
      >
        {editError ? <Banner tone="error" text={editError} /> : null}
        {selfEditing ? (
          <Banner
            tone="info"
            text="You cannot change your own role or deactivate your own account."
          />
        ) : null}

        <Field label="Role" hint={ROLE_HINTS[editRole]}>
          <ChoiceChips
            options={ROLES}
            value={editRole}
            onChange={(value) => {
              setEditRole(value);
              if (editError) setEditError(null);
            }}
            labels={ROLE_LABELS}
            disabled={savingUser || Boolean(selfEditing)}
          />
        </Field>

        {editRole === "leader" ? (
          <Field label="Auxiliary or group">
            <ChoiceChips
              options={ORGANIZATIONS}
              value={editOrganization}
              onChange={setEditOrganization}
              disabled={savingUser || Boolean(selfEditing)}
            />
          </Field>
        ) : null}

        <View style={styles.activeRow}>
          <View style={styles.activeCopy}>
            <Text style={styles.activeTitle}>Account active</Text>
            <Text style={styles.activeHint}>
              Deactivated accounts cannot sign in, but their history stays in
              the ward records.
            </Text>
          </View>
          <Switch
            value={editActive}
            onValueChange={setEditActive}
            disabled={savingUser || Boolean(selfEditing)}
            trackColor={{ false: colors.bgDeep, true: colors.forestSoft }}
            thumbColor={editActive ? colors.forest : colors.inkFaint}
          />
        </View>
      </ModalSheet>

      <ConfirmModal
        visible={revokeTarget !== null}
        title="Revoke this invitation?"
        message={
          revokeTarget
            ? `The invitation link for ${revokeTarget.email} will stop working immediately.`
            : ""
        }
        confirmLabel="Revoke invitation"
        tone="danger"
        busy={revoking}
        onConfirm={() => void confirmRevoke()}
        onClose={() => setRevokeTarget(null)}
      />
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
    gap: 16,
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
    fontSize: 30,
    fontWeight: "700",
    letterSpacing: -0.5,
    lineHeight: 34,
  },
  intro: {
    color: colors.inkSoft,
    fontSize: 13.5,
    lineHeight: 20,
  },
  list: {
    gap: 10,
  },
  emptyInvites: {
    padding: 14,
  },
  emptyInvitesText: {
    color: colors.inkSoft,
    fontSize: 12.5,
    fontWeight: "600",
  },
  inviteCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 14,
  },
  inviteCopy: {
    flex: 1,
    gap: 2,
    minWidth: 0,
  },
  inviteEmail: {
    color: colors.ink,
    fontSize: 13.5,
    fontWeight: "700",
  },
  inviteMeta: {
    color: colors.inkFaint,
    fontSize: 11,
    fontWeight: "600",
  },
  userCard: {
    padding: 14,
  },
  userTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: colors.forest,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarInactive: {
    backgroundColor: colors.inkFaint,
  },
  avatarText: {
    color: colors.lime,
    fontSize: 13,
    fontWeight: "800",
  },
  userCopy: {
    flex: 1,
    gap: 2,
    minWidth: 0,
  },
  userNameRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 5,
  },
  userName: {
    color: colors.ink,
    fontSize: 14.5,
    fontWeight: "700",
  },
  userEmail: {
    color: colors.inkSoft,
    fontSize: 11.5,
    fontWeight: "600",
  },
  userRole: {
    color: colors.forest,
    fontSize: 11.5,
    fontWeight: "700",
  },
  modalButton: {
    flex: 1,
  },
  linkCard: {
    gap: 6,
    backgroundColor: colors.paperSoft,
  },
  linkLabel: {
    color: colors.inkFaint,
    fontSize: 9.5,
    fontWeight: "800",
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  linkText: {
    color: colors.forestDeep,
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 19,
  },
  inviteHint: {
    color: colors.inkFaint,
    fontSize: 12,
    lineHeight: 18,
  },
  activeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 13,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.paper,
  },
  activeCopy: {
    flex: 1,
    gap: 2,
  },
  activeTitle: {
    color: colors.ink,
    fontSize: 13.5,
    fontWeight: "700",
  },
  activeHint: {
    color: colors.inkFaint,
    fontSize: 11.5,
    lineHeight: 16,
  },
});

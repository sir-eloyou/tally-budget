"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  CircleAlert,
  Copy,
  Link2,
  LoaderCircle,
  MailPlus,
  Save,
  UserPlus,
  X,
} from "lucide-react";
import {
  ORGANIZATIONS,
  ROLE_LABELS,
  ROLES,
  type Organization,
  type Role,
} from "@/lib/types";

export interface TeamUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  organization: Organization | null;
  active: boolean;
  createdAt: string;
}

export interface PendingInvite {
  id: string;
  email: string;
  role: Role;
  organization: Organization | null;
  createdAt: string;
  expiresAt: string;
}

interface TeamPanelProps {
  initialUsers: TeamUser[];
  initialInvites: PendingInvite[];
  currentUserId: string;
}

const ROLE_HINTS: Record<Role, string> = {
  bishopric:
    "Sets organization budget allocations, approves activity budgets, and sees every activity and receipt.",
  clerk:
    "Verifies or rejects receipts, marks expenses reimbursed, closes activities, and manages accounts.",
  leader:
    "Creates activities and logs expenses for their own auxiliary or group only.",
  member:
    "Sees activity names, dates, and descriptions. No budgets, expenses, or receipts.",
};

function roleText(role: Role, organization: Organization | null): string {
  return `${ROLE_LABELS[role]}${organization ? ` · ${organization}` : ""}`;
}

export function TeamPanel({
  initialUsers,
  initialInvites,
  currentUserId,
}: TeamPanelProps) {
  const router = useRouter();
  const [users, setUsers] = useState<TeamUser[]>(initialUsers);
  const [invites, setInvites] = useState<PendingInvite[]>(initialInvites);

  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("member");
  const [organization, setOrganization] = useState<Organization>("Relief Society");
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [createdLink, setCreatedLink] = useState<string | null>(null);
  const [createdFor, setCreatedFor] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  async function createInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (creating) return;
    setInviteError(null);
    setCreatedLink(null);
    setCopied(false);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setInviteError("Enter a valid email address.");
      return;
    }

    setCreating(true);
    try {
      const response = await fetch("/api/invites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          role,
          organization: role === "leader" ? organization : undefined,
        }),
      });
      const result = (await response.json().catch(() => null)) as
        | {
            error?: string;
            invite?: {
              id: string;
              email: string;
              role: Role;
              organization: Organization | null;
              expiresAt: string;
              token: string;
            };
          }
        | null;
      if (!response.ok || !result?.invite) {
        throw new Error(result?.error || "Could not create the invitation.");
      }

      const invite = result.invite;
      const link = `${window.location.origin}/invite/${invite.token}`;
      setCreatedLink(link);
      setCreatedFor(invite.email);
      setInvites((previous) => [
        {
          id: invite.id,
          email: invite.email,
          role: invite.role,
          organization: invite.organization,
          createdAt: new Date().toISOString(),
          expiresAt: invite.expiresAt,
        },
        ...previous.filter((item) => item.email !== invite.email),
      ]);
      setEmail("");
      router.refresh();
    } catch (caught) {
      setInviteError(
        caught instanceof Error
          ? caught.message
          : "Could not create the invitation. Please try again.",
      );
    } finally {
      setCreating(false);
    }
  }

  async function copyLink() {
    if (!createdLink) return;
    try {
      await navigator.clipboard.writeText(createdLink);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      const input = document.getElementById("invite-link") as HTMLInputElement | null;
      input?.select();
    }
  }

  async function revokeInvite(id: string) {
    if (revokingId) return;
    setRevokingId(id);
    setInviteError(null);
    try {
      const response = await fetch(`/api/invites/${id}`, { method: "DELETE" });
      const result = (await response.json().catch(() => null)) as
        | { error?: string }
        | null;
      if (!response.ok) {
        throw new Error(result?.error || "Could not revoke the invitation.");
      }
      setInvites((previous) => previous.filter((item) => item.id !== id));
      router.refresh();
    } catch (caught) {
      setInviteError(
        caught instanceof Error
          ? caught.message
          : "Could not revoke the invitation.",
      );
    } finally {
      setRevokingId(null);
    }
  }

  return (
    <div className="team-layout">
      <section className="panel team-panel" aria-labelledby="invite-heading">
        <div className="panel-heading">
          <span className="step-chip">Invite</span>
          <h2 id="invite-heading">Add someone to the ward</h2>
          <p>
            Create a one-time invitation link, then share it with the person.
            Links expire after 7 days.
          </p>
        </div>

        {inviteError ? (
          <div className="alert alert-error" role="alert">
            <CircleAlert size={17} aria-hidden="true" />
            <span>{inviteError}</span>
          </div>
        ) : null}

        <form className="form-stack" onSubmit={createInvite} noValidate>
          <div className="field-row">
            <div className="field">
              <label htmlFor="invite-email">
                Email <span className="req">*</span>
              </label>
              <input
                id="invite-email"
                name="email"
                className="input"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="name@ward.org"
                autoComplete="off"
              />
            </div>
            <div className="field">
              <label htmlFor="invite-role">
                Role <span className="req">*</span>
              </label>
              <select
                id="invite-role"
                name="role"
                className="select"
                value={role}
                onChange={(event) => setRole(event.target.value as Role)}
              >
                {ROLES.map((item) => (
                  <option key={item} value={item}>
                    {ROLE_LABELS[item]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {role === "leader" ? (
            <div className="field">
              <label htmlFor="invite-organization">
                Auxiliary or group <span className="req">*</span>
              </label>
              <select
                id="invite-organization"
                name="organization"
                className="select"
                value={organization}
                onChange={(event) =>
                  setOrganization(event.target.value as Organization)
                }
              >
                {ORGANIZATIONS.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          <p className="field-hint">{ROLE_HINTS[role]}</p>

          <div className="form-actions">
            <button
              type="submit"
              className="button button-primary"
              disabled={creating}
              aria-busy={creating}
            >
              {creating ? (
                <>
                  <LoaderCircle size={17} className="spin" aria-hidden="true" />
                  Creating link…
                </>
              ) : (
                <>
                  <UserPlus size={17} aria-hidden="true" />
                  Create invite link
                </>
              )}
            </button>
          </div>
        </form>

        {createdLink ? (
          <div className="invite-created" role="status">
            <span className="invite-created-title">
              <Link2 size={15} aria-hidden="true" />
              Invitation link for {createdFor}
            </span>
            <div className="invite-link-row">
              <input
                id="invite-link"
                className="input"
                type="text"
                readOnly
                value={createdLink}
                onFocus={(event) => event.target.select()}
              />
              <button
                type="button"
                className="button button-secondary button-small"
                onClick={copyLink}
              >
                {copied ? (
                  <>
                    <Check size={15} aria-hidden="true" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy size={15} aria-hidden="true" />
                    Copy
                  </>
                )}
              </button>
            </div>
            <p className="field-hint">
              Share this link directly with {createdFor}. It only works once.
            </p>
          </div>
        ) : null}
      </section>

      <section className="panel team-panel" aria-labelledby="invites-heading">
        <div className="panel-heading">
          <span className="step-chip">
            <MailPlus size={13} aria-hidden="true" /> Pending
          </span>
          <h2 id="invites-heading">Pending invitations</h2>
          <p>
            {invites.length === 0
              ? "No invitations are waiting to be accepted."
              : `${invites.length} ${invites.length === 1 ? "invitation is" : "invitations are"} waiting to be accepted.`}
          </p>
        </div>
        {invites.length > 0 ? (
          <ul className="invite-list">
            {invites.map((invite) => (
              <li key={invite.id} className="invite-item">
                <div className="invite-copy">
                  <strong>{invite.email}</strong>
                  <span>
                    {roleText(invite.role, invite.organization)} · expires{" "}
                    {new Date(invite.expiresAt).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                    })}
                  </span>
                </div>
                <button
                  type="button"
                  className="button button-danger-ghost button-small"
                  onClick={() => revokeInvite(invite.id)}
                  disabled={revokingId === invite.id}
                >
                  {revokingId === invite.id ? (
                    <LoaderCircle size={15} className="spin" aria-hidden="true" />
                  ) : (
                    <X size={15} aria-hidden="true" />
                  )}
                  Revoke
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      <section
        className="panel team-panel team-users-panel"
        aria-labelledby="users-heading"
      >
        <div className="panel-heading">
          <span className="step-chip">Accounts</span>
          <h2 id="users-heading">Ward accounts &amp; roles</h2>
          <p>
            Change a role, move a leader to another auxiliary, or deactivate an
            account. You can&apos;t change your own role or remove the last
            bishopric account.
          </p>
        </div>

        <ul className="user-list">
          {users.map((user) => (
            <UserRow
              key={user.id}
              user={user}
              isSelf={user.id === currentUserId}
              onSaved={(updated) => {
                setUsers((previous) =>
                  previous.map((item) => (item.id === updated.id ? updated : item)),
                );
                router.refresh();
              }}
            />
          ))}
        </ul>
      </section>
    </div>
  );
}

function UserRow({
  user,
  isSelf,
  onSaved,
}: {
  user: TeamUser;
  isSelf: boolean;
  onSaved: (user: TeamUser) => void;
}) {
  const [role, setRole] = useState<Role>(user.role);
  const [organization, setOrganization] = useState<Organization>(
    user.organization ?? "Relief Society",
  );
  const [active, setActive] = useState(user.active);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const dirty =
    role !== user.role ||
    active !== user.active ||
    (role === "leader" && organization !== user.organization);

  async function save() {
    if (saving || !dirty) return;
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const response = await fetch(`/api/users/${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role,
          organization: role === "leader" ? organization : null,
          active,
        }),
      });
      const result = (await response.json().catch(() => null)) as
        | { error?: string; user?: TeamUser }
        | null;
      if (!response.ok || !result?.user) {
        throw new Error(result?.error || "Could not update the account.");
      }
      setSaved(true);
      onSaved(result.user);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Could not update the account.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <li className={`user-row ${active ? "" : "is-inactive"}`}>
      <div className="user-identity">
        <strong>
          {user.name}
          {isSelf ? <span className="you-tag">you</span> : null}
        </strong>
        <span>{user.email}</span>
        {!active ? <span className="inactive-tag">Deactivated</span> : null}
      </div>

      <div className="user-controls">
        <div className="field">
          <label htmlFor={`user-role-${user.id}`} className="sr-only">
            Role for {user.name}
          </label>
          <select
            id={`user-role-${user.id}`}
            className="select select-small"
            value={role}
            disabled={isSelf}
            onChange={(event) => {
              setRole(event.target.value as Role);
              setSaved(false);
            }}
          >
            {ROLES.map((item) => (
              <option key={item} value={item}>
                {ROLE_LABELS[item]}
              </option>
            ))}
          </select>
        </div>

        {role === "leader" ? (
          <div className="field">
            <label htmlFor={`user-org-${user.id}`} className="sr-only">
              Organization for {user.name}
            </label>
            <select
              id={`user-org-${user.id}`}
              className="select select-small"
              value={organization}
              disabled={isSelf}
              onChange={(event) => {
                setOrganization(event.target.value as Organization);
                setSaved(false);
              }}
            >
              {ORGANIZATIONS.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        <label className="checkbox-chip">
          <input
            type="checkbox"
            checked={active}
            disabled={isSelf}
            onChange={(event) => {
              setActive(event.target.checked);
              setSaved(false);
            }}
          />
          Active
        </label>

        <button
          type="button"
          className="button button-secondary button-small"
          onClick={save}
          disabled={!dirty || saving}
          aria-busy={saving}
        >
          {saving ? (
            <LoaderCircle size={15} className="spin" aria-hidden="true" />
          ) : saved && !dirty ? (
            <Check size={15} aria-hidden="true" />
          ) : (
            <Save size={15} aria-hidden="true" />
          )}
          {saved && !dirty ? "Saved" : "Save"}
        </button>
      </div>
      {error ? (
        <p className="field-error user-row-error" role="alert">
          <CircleAlert size={13} aria-hidden="true" />
          {error}
        </p>
      ) : null}
    </li>
  );
}

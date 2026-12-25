import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { TeamPanel, type PendingInvite, type TeamUser } from "@/components/TeamPanel";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { canManageTeam } from "@/lib/permissions";

export const metadata: Metadata = {
  title: "Ward team",
};

export const dynamic = "force-dynamic";

export default async function TeamPage() {
  const user = await requireUser();
  if (!canManageTeam(user)) redirect("/");

  const db = await getDb();
  const ward = db.wards.find((item) => item.id === user.wardId) ?? null;
  const now = Date.now();

  const users: TeamUser[] = db.users
    .filter((item) => item.wardId === user.wardId)
    .map((item) => ({
      id: item.id,
      name: item.name,
      email: item.email,
      role: item.role,
      organization: item.organization,
      active: item.active,
      createdAt: item.createdAt,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const invites: PendingInvite[] = db.invites
    .filter(
      (invite) =>
        invite.wardId === user.wardId &&
        invite.usedAt === null &&
        new Date(invite.expiresAt).getTime() > now,
    )
    .map((invite) => ({
      id: invite.id,
      email: invite.email,
      role: invite.role,
      organization: invite.organization,
      createdAt: invite.createdAt,
      expiresAt: invite.expiresAt,
    }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <div className="container page team-page">
      <div className="page-heading">
        <span className="eyebrow">
          <span className="eyebrow-dot" aria-hidden="true" />
          {ward ? ward.name : "Ward"} · accounts &amp; roles
        </span>
        <h1>Who keeps the ward books</h1>
        <p>
          Invite the bishopric, ward clerks, auxiliary leaders, and ward
          members. Each role sees a different part of the budget — members
          never see financial details.
        </p>
      </div>

      <TeamPanel
        initialUsers={users}
        initialInvites={invites}
        currentUserId={user.id}
      />
    </div>
  );
}

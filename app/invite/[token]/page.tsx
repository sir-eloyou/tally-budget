import type { Metadata } from "next";
import Link from "next/link";
import { AuthLayout } from "@/components/AuthLayout";
import { InviteForm } from "@/components/InviteForm";
import { hashToken } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { ROLE_LABELS } from "@/lib/types";

export const metadata: Metadata = {
  title: "Accept invitation",
};

export const dynamic = "force-dynamic";

export default async function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const db = await getDb();
  const now = Date.now();
  const invite = db.invites.find((item) => item.tokenHash === hashToken(token));
  const valid =
    invite &&
    invite.usedAt === null &&
    new Date(invite.expiresAt).getTime() > now;

  if (!valid || !invite) {
    return (
      <AuthLayout
        eyebrow="Invitation"
        title={
          <>
            This invitation <em>isn&apos;t valid.</em>
          </>
        }
        intro="It may have expired, already been used, or been revoked. Ask the bishopric or ward clerk for a new invitation link."
      >
        <div className="auth-form">
          <Link href="/login" className="button button-primary button-large auth-submit">
            Go to sign in
          </Link>
        </div>
      </AuthLayout>
    );
  }

  const ward = db.wards.find((item) => item.id === invite.wardId);

  return (
    <AuthLayout
      eyebrow={ward ? ward.name : "Ward invitation"}
      title={
        <>
          You&apos;ve been invited to <em>help with the ward books.</em>
        </>
      }
      intro="Set your name and a password, then confirm your email address to activate the account. Your role decides what you can see and do."
    >
      <InviteForm
        token={token}
        email={invite.email}
        roleLabel={ROLE_LABELS[invite.role]}
        organization={invite.organization}
      />
    </AuthLayout>
  );
}

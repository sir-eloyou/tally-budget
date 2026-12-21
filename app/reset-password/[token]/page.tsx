import type { Metadata } from "next";
import Link from "next/link";
import { AuthLayout } from "@/components/AuthLayout";
import { ResetPasswordForm } from "@/components/ResetPasswordForm";
import { hashToken } from "@/lib/auth";
import { getDb } from "@/lib/db";

export const metadata: Metadata = {
  title: "Reset password",
};

export const dynamic = "force-dynamic";

export default async function ResetPasswordPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const db = await getDb();
  const now = Date.now();
  const user = db.users.find(
    (item) =>
      item.resetTokenHash === hashToken(token) &&
      item.resetExpiresAt !== null &&
      new Date(item.resetExpiresAt).getTime() > now &&
      item.active,
  );

  if (!user) {
    return (
      <AuthLayout
        eyebrow="Account recovery"
        title={
          <>
            This reset link <em>isn&apos;t valid.</em>
          </>
        }
        intro="It may have expired or already been used. Request a new reset link to try again."
        back={{ href: "/login", label: "Back to sign in" }}
      >
        <div className="auth-form">
          <Link href="/forgot-password" className="button button-primary button-large auth-submit">
            Request a new link
          </Link>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      eyebrow="Account recovery"
      title={
        <>
          Choose a <em>new password.</em>
        </>
      }
      intro="Enter a new password for your account. You'll be signed in automatically."
      back={{ href: "/login", label: "Back to sign in" }}
    >
      <ResetPasswordForm token={token} />
    </AuthLayout>
  );
}

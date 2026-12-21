import type { Metadata } from "next";
import { AuthLayout } from "@/components/AuthLayout";
import { ResetPasswordForm } from "@/components/ResetPasswordForm";

export const metadata: Metadata = {
  title: "Reset password",
};

export const dynamic = "force-dynamic";

export default function ResetPasswordPage() {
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
      <ResetPasswordForm />
    </AuthLayout>
  );
}

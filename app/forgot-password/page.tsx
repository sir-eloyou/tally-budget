import type { Metadata } from "next";
import { AuthLayout } from "@/components/AuthLayout";
import { ForgotPasswordForm } from "@/components/ForgotPasswordForm";

export const metadata: Metadata = {
  title: "Forgot password",
};

export const dynamic = "force-dynamic";

export default function ForgotPasswordPage() {
  return (
    <AuthLayout
      eyebrow="Account recovery"
      title={
        <>
          Reset your <em>password.</em>
        </>
      }
      intro="Enter the email on your account and we'll give you a link to choose a new password."
      back={{ href: "/login", label: "Back to sign in" }}
    >
      <ForgotPasswordForm />
    </AuthLayout>
  );
}

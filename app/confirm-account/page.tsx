import type { Metadata } from "next";
import { AuthLayout } from "@/components/AuthLayout";
import { ConfirmAccountPanel } from "@/components/ConfirmAccountPanel";

export const metadata: Metadata = {
  title: "Confirm your email",
};

export const dynamic = "force-dynamic";

export default function ConfirmAccountPage() {
  return (
    <AuthLayout
      eyebrow="Account confirmation"
      title={
        <>
          Confirm your <em>email.</em>
        </>
      }
      intro="One moment while we confirm the address on your account."
      back={{ href: "/login", label: "Back to sign in" }}
    >
      <ConfirmAccountPanel />
    </AuthLayout>
  );
}

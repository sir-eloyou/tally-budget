import type { Metadata } from "next";
import { AuthLayout } from "@/components/AuthLayout";
import { SetupForm } from "@/components/SetupForm";

export const metadata: Metadata = {
  title: "Set up the ward",
};

export const dynamic = "force-dynamic";

export default async function SetupPage() {
  return (
    <AuthLayout
      eyebrow="First-time setup"
      title={
        <>
          Set up <em>your ward&apos;s books.</em>
        </>
      }
      intro="Create the first account for this ward. The bishopric sets budget allocations and approves activities; the ward clerk verifies receipts and manages accounts."
      back={{ href: "/login", label: "Back to sign in" }}
    >
      <SetupForm />
    </AuthLayout>
  );
}

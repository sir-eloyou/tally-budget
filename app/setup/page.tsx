import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthLayout } from "@/components/AuthLayout";
import { SetupForm } from "@/components/SetupForm";
import { getDb } from "@/lib/db";

export const metadata: Metadata = {
  title: "Set up the ward",
};

export const dynamic = "force-dynamic";

export default async function SetupPage() {
  const db = await getDb();
  if (db.users.length > 0) redirect("/login");

  return (
    <AuthLayout
      eyebrow="First-time setup"
      title={
        <>
          Set up <em>your ward&apos;s books.</em>
        </>
      }
      intro="Create the first account for this ward. The bishopric sets budget allocations and approves activities; the ward clerk verifies receipts and manages accounts."
    >
      <SetupForm />
    </AuthLayout>
  );
}

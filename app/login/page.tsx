import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthLayout } from "@/components/AuthLayout";
import { LoginForm } from "@/components/LoginForm";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";

export const metadata: Metadata = {
  title: "Sign in",
};

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const db = await getDb();
  if (db.users.length === 0) redirect("/setup");

  const user = await getCurrentUser();
  if (user) redirect("/");

  const ward = db.wards[0];

  return (
    <AuthLayout
      eyebrow={ward ? ward.name : "Ward activity budgets"}
      title={
        <>
          Welcome back to <em>the ward books.</em>
        </>
      }
      intro="Sign in to plan activities, log expenses with receipts, and keep the bishopric and ward clerk in the loop."
    >
      <LoginForm />
    </AuthLayout>
  );
}

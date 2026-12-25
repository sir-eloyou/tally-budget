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

  return (
    <AuthLayout
      eyebrow="Ward activity budgets"
      title={
        <>
          Welcome back to <em>the ward books.</em>
        </>
      }
      intro="Sign in to plan activities, log expenses with receipts, and keep the bishopric and ward clerk in the loop."
    >
      <LoginForm />
      <p className="auth-hint" style={{ marginTop: 12, textAlign: "center" }}>
        <a href="/forgot-password">Forgot your password?</a>
      </p>
      <div style={{ marginTop: 20, textAlign: "center" }}>
        <a href="/setup" className="button button-ghost button-large" style={{ width: "100%" }}>
          Set up a new ward
        </a>
      </div>
    </AuthLayout>
  );
}

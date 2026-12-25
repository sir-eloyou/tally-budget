import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import {
  ActivityForm,
  type AllocationInfo,
} from "@/components/ActivityForm";
import { requireUser } from "@/lib/auth";
import { currentYear, listOrgBudgetSummaries } from "@/lib/budget";
import { getDb } from "@/lib/db";
import { DEFAULT_CURRENCY } from "@/lib/types";

export const metadata: Metadata = {
  title: "New activity",
};

export const dynamic = "force-dynamic";

export default async function NewActivityPage() {
  const user = await requireUser();
  if (user.role === "member") redirect("/");

  const db = await getDb();
  const ward = db.wards.find((item) => item.id === user.wardId) ?? null;
  const wardCurrency = ward?.currency ?? DEFAULT_CURRENCY;
  const year = currentYear();
  const allocations: AllocationInfo[] = listOrgBudgetSummaries(
    db,
    year,
    wardCurrency,
    user.wardId,
  ).map((summary) => ({
    organization: summary.organization,
    year: summary.year,
    allocatedCents: summary.allocatedCents,
    currency: summary.currency,
    remainingToPlanCents: summary.remainingToPlanCents,
  }));

  return (
    <div className="container form-page">
      <Link href="/" className="back-link">
        <ArrowLeft size={16} aria-hidden="true" />
        All ward activities
      </Link>

      <div className="page-heading">
        <span className="eyebrow">
          <span className="eyebrow-dot" aria-hidden="true" />
          New ward activity
        </span>
        <h1>What is your ward planning?</h1>
        <p>
          Name the activity, choose the auxiliary or group, and set a budget
          and timeframe. The bishopric approves the budget, then you can log
          expenses with receipts as you go.
        </p>
      </div>

      <ActivityForm
        actor={{ role: user.role, organization: user.organization }}
        wardCurrency={wardCurrency}
        allocations={allocations}
      />
    </div>
  );
}

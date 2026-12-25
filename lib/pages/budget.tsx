import type { Metadata } from "next";
import { redirect } from "next/navigation";
import {
  AllocationForm,
  type AllocationRow,
} from "@/components/AllocationForm";
import { requireUser } from "@/lib/auth";
import { currentYear, listOrgBudgetSummaries } from "@/lib/budget";
import { getDb } from "@/lib/db";
import { canSetAllocations } from "@/lib/permissions";
import { DEFAULT_CURRENCY } from "@/lib/types";

export const metadata: Metadata = {
  title: "Budget allocations",
};

export const dynamic = "force-dynamic";

export default async function BudgetPage() {
  const user = await requireUser();
  if (user.role === "member") redirect("/");

  const db = await getDb();
  const ward = db.wards.find((item) => item.id === user.wardId) ?? null;
  const year = currentYear();
  const currency = ward?.currency ?? DEFAULT_CURRENCY;
  const allSummaries = listOrgBudgetSummaries(db, year, currency, user.wardId);
  const summaries =
    user.role === "leader"
      ? allSummaries.filter((item) => item.organization === user.organization)
      : allSummaries;

  const rows: AllocationRow[] = summaries.map((summary) => ({
    organization: summary.organization,
    allocatedCents: summary.allocatedCents,
    currency: summary.currency,
    budgetedCents: summary.budgetedCents,
    spentCents: summary.spentCents,
    pendingCents: summary.pendingCents,
    remainingToPlanCents: summary.remainingToPlanCents,
    activityCount: summary.activityCount,
  }));

  const canEdit = canSetAllocations(user);

  return (
    <div className="container page budget-page">
      <div className="page-heading">
        <span className="eyebrow">
          <span className="eyebrow-dot" aria-hidden="true" />
          {ward ? ward.name : "Ward"} · {year} budget
        </span>
        <h1>Organization budget allocations</h1>
        <p>
          {user.role === "leader"
            ? `This is the ${user.organization} allocation for ${year}. The bishopric sets it; your activities and expenses count against it.`
            : canEdit
              ? `Set how much each auxiliary or group may plan for in ${year}. Leaders see their own allocation and can't create an activity that goes over what's left to plan.`
              : `These are the ${year} allocations set by the bishopric. You can see what each organization has planned, spent, and has left.`}
        </p>
      </div>

      <AllocationForm year={year} currency={currency} rows={rows} canEdit={canEdit} />
    </div>
  );
}

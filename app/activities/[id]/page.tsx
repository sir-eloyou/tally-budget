import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import {
  ArrowLeft,
  CalendarDays,
  Clock,
  Paperclip,
  PiggyBank,
  ReceiptText,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { ActivityWorkflowActions } from "@/components/ActivityWorkflowActions";
import { DeleteActivityButton } from "@/components/DeleteActivityButton";
import { ExpenseSection } from "@/components/ExpenseSection";
import { ProgressBar } from "@/components/ProgressBar";
import {
  ActivityCategoryIcon,
  ExpenseCategoryIcon,
  categorySlug,
} from "@/components/categoryMeta";
import { buildActivityDetail } from "@/lib/activity";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { activityWardId, auditInWard } from "@/lib/wardScope";
import {
  formatCurrency,
  formatDateRange,
  formatDateTime,
  formatPercent,
} from "@/lib/format";
import {
  canApproveActivity,
  canCloseActivity,
  canDeleteActivity,
  canViewActivity,
} from "@/lib/permissions";
import {
  ACTIVITY_STATUS_LABELS,
  EXPENSE_CATEGORIES,
} from "@/lib/types";

export const dynamic = "force-dynamic";

interface ActivityPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({
  params,
}: ActivityPageProps): Promise<Metadata> {
  const { id } = await params;
  const db = await getDb();
  const activity = db.activities.find((item) => item.id === id);
  return { title: activity ? activity.name : "Activity not found" };
}

function DetailStat({
  icon: Icon,
  label,
  value,
  hint,
  tone,
  featured = false,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  hint: string;
  tone: "forest" | "clay" | "lime";
  featured?: boolean;
}) {
  return (
    <div className={`stat-card stat-${tone} ${featured ? "stat-featured" : ""}`}>
      <span className="stat-icon" aria-hidden="true">
        <Icon size={21} strokeWidth={2.1} />
      </span>
      <div className="stat-copy">
        <span className="stat-label">{label}</span>
        <strong className="stat-value">{value}</strong>
        <span className="stat-hint">{hint}</span>
      </div>
    </div>
  );
}

export default async function ActivityPage({ params }: ActivityPageProps) {
  await connection();
  const user = await requireUser();
  const { id } = await params;
  const db = await getDb();
  const detail = buildActivityDetail(db, id);

  if (!detail || activityWardId(db, detail) !== user.wardId || !canViewActivity(user, detail))
    notFound();

  const isOver = detail.remainingCents < 0;
  const leftTone: "clay" | "lime" = isOver ? "clay" : "lime";

  // Members see what the ward is planning, never the money.
  if (user.role === "member") {
    return (
      <div className="container page detail-page">
        <Link href="/" className="back-link">
          <ArrowLeft size={16} aria-hidden="true" />
          All ward activities
        </Link>

        <header className="detail-header">
          <div className="detail-heading">
            <span
              className={`category-pill cat-${categorySlug(detail.category)}`}
            >
              <ActivityCategoryIcon category={detail.category} />
              {detail.category}
            </span>
            <h1>{detail.name}</h1>
            {detail.description ? <p>{detail.description}</p> : null}
            <span className="card-dates">
              <CalendarDays size={14} aria-hidden="true" />
              {formatDateRange(detail.startDate, detail.endDate)}
            </span>
          </div>
        </header>

        <section className="panel member-note" aria-label="Activity information">
          <span className="member-note-icon" aria-hidden="true">
            <ReceiptText size={20} strokeWidth={2.1} />
          </span>
          <div>
            <h2>Activity details</h2>
            <p>
              This activity is being planned by the {detail.category} of the
              ward. Budgets, expenses, and receipts are private to ward
              leadership.
            </p>
          </div>
        </section>
      </div>
    );
  }

  const isClosed = detail.status === "closed";
  const breakdown = EXPENSE_CATEGORIES.map((category) => ({
    category,
    cents: detail.expenses
      .filter(
        (expense) =>
          expense.category === category &&
          (expense.status === "verified" || expense.status === "reimbursed"),
      )
      .reduce((total, expense) => total + expense.amountCents, 0),
  }))
    .filter((item) => item.cents > 0)
    .sort((a, b) => b.cents - a.cents);

  const expenseIds = new Set(detail.expenses.map((expense) => expense.id));
  const trail = auditInWard(db, user.wardId)
    .filter(
      (entry) =>
        (entry.entityType === "activity" && entry.entityId === detail.id) ||
        (entry.entityType === "expense" && expenseIds.has(entry.entityId)),
    )
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 10);

  const showApprove = canApproveActivity(user) && detail.status === "planned";
  const showClose = canCloseActivity(user) && detail.status === "approved";
  const showDelete = canDeleteActivity(user, detail, detail.expenseCount);

  return (
    <div className="container page detail-page">
      <Link href="/" className="back-link">
        <ArrowLeft size={16} aria-hidden="true" />
        All ward activities
      </Link>

      <header className="detail-header">
        <div className="detail-heading">
          <div className="detail-pills">
            <span
              className={`category-pill cat-${categorySlug(detail.category)}`}
            >
              <ActivityCategoryIcon category={detail.category} />
              {detail.category}
            </span>
            <span
              className={`status-pill activity-status status-${detail.status}`}
              data-activity-status={detail.status}
            >
              {ACTIVITY_STATUS_LABELS[detail.status]}
            </span>
          </div>
          <h1>{detail.name}</h1>
          {detail.description ? <p>{detail.description}</p> : null}
          <span className="card-dates">
            <CalendarDays size={14} aria-hidden="true" />
            {formatDateRange(detail.startDate, detail.endDate)}
          </span>
        </div>
        <div className="detail-header-actions">
          {showApprove ? (
            <ActivityWorkflowActions
              activityId={detail.id}
              action="approve"
              buttonLabel="Approve budget"
              buttonTone="primary"
              modalTitle="Approve this budget?"
              modalCopy={`Approve ${formatCurrency(detail.budgetCents, detail.currency)} for "${detail.name}"? Once approved, the activity's leaders and ward clerk can log expenses against it.`}
              confirmLabel="Approve budget"
              busyLabel="Approving…"
            />
          ) : null}
          {showClose ? (
            <ActivityWorkflowActions
              activityId={detail.id}
              action="close"
              buttonLabel="Close activity"
              buttonTone="secondary"
              modalTitle="Close this activity?"
              modalCopy={`Close "${detail.name}"? No more expenses can be logged after it is closed. Verify or reject any submitted expenses first.`}
              confirmLabel="Close activity"
              busyLabel="Closing…"
            />
          ) : null}
          {showDelete ? (
            <DeleteActivityButton
              activityId={detail.id}
              activityName={detail.name}
              expenseCount={detail.expenseCount}
            />
          ) : null}
        </div>
      </header>

      {detail.status === "planned" ? (
        <div className="alert alert-info" role="status">
          <Clock size={17} aria-hidden="true" />
          <span>
            This activity is awaiting bishopric approval. Expenses can be
            logged once the budget is approved.
          </span>
        </div>
      ) : null}
      {isClosed ? (
        <div className="alert alert-info" role="status">
          <Clock size={17} aria-hidden="true" />
          <span>
            This activity is closed. Its budget and receipts are kept for the
            ward records, but no more expenses can be logged.
          </span>
        </div>
      ) : null}

      <section className="totals-grid detail-stats" aria-label="Activity totals">
        <DetailStat
          icon={Wallet}
          label="Budget"
          value={formatCurrency(detail.budgetCents, detail.currency)}
          hint={`${detail.currency} · ${detail.expenseCount} ${
            detail.expenseCount === 1 ? "expense" : "expenses"
          } logged`}
          tone="forest"
          featured
        />
        <DetailStat
          icon={ReceiptText}
          label="Spent"
          value={formatCurrency(detail.spentCents, detail.currency)}
          hint={
            detail.pendingCents > 0
              ? `${formatCurrency(detail.pendingCents, detail.currency)} awaiting verification`
              : `${formatPercent(detail.percentUsed)} of budget used`
          }
          tone="clay"
        />
        <DetailStat
          icon={PiggyBank}
          label={isOver ? "Over budget" : "Left to spend"}
          value={formatCurrency(Math.abs(detail.remainingCents), detail.currency)}
          hint={isOver ? "Trim spending or ask about the budget" : "Still available for this activity"}
          tone={leftTone}
        />
        <DetailStat
          icon={Paperclip}
          label="Receipts on file"
          value={String(detail.receiptCount)}
          hint={
            detail.expenseCount === 0
              ? "No receipts yet"
              : detail.receiptCount === detail.expenseCount
                ? "100% backed by proof"
                : "Receipts attached to expenses"
          }
          tone="forest"
        />
      </section>

      <div className="detail-layout">
        <div className="detail-main">
          <section className="panel budget-panel" aria-label="Budget progress">
            <div className="budget-top">
              <h2>{isOver ? "Over budget" : "Budget used"}</h2>
              <span>
                <strong>{formatPercent(detail.percentUsed)}</strong> of{" "}
                {formatCurrency(detail.budgetCents, detail.currency)} used
              </span>
            </div>
            <ProgressBar percent={detail.percentUsed} over={isOver} size="lg" />
            <div className="budget-legend">
              <span>
                Spent{" "}
                <strong>{formatCurrency(detail.spentCents, detail.currency)}</strong>
              </span>
              {detail.pendingCents > 0 ? (
                <span>
                  Pending{" "}
                  <strong>{formatCurrency(detail.pendingCents, detail.currency)}</strong>
                </span>
              ) : null}
              <span className={isOver ? "text-danger" : ""}>
                {isOver
                  ? `${formatCurrency(-detail.remainingCents, detail.currency)} over budget`
                  : `${formatCurrency(detail.remainingCents, detail.currency)} left to spend`}
              </span>
            </div>
          </section>

          <ExpenseSection
            activityId={detail.id}
            activityName={detail.name}
            activityCategory={detail.category}
            activityStatus={detail.status}
            currency={detail.currency}
            expenses={detail.expenses}
            actor={{
              id: user.id,
              role: user.role,
              organization: user.organization,
            }}
          />
        </div>

        <aside className="detail-aside">
          <section
            className="panel side-panel"
            aria-labelledby="breakdown-heading"
          >
            <h2 id="breakdown-heading">Spending by category</h2>
            <p>Where the {formatCurrency(detail.spentCents, detail.currency)} went.</p>
            {breakdown.length > 0 ? (
              <ul className="breakdown-list">
                {breakdown.map((item) => {
                  const share =
                    detail.spentCents > 0
                      ? (item.cents / detail.spentCents) * 100
                      : 0;
                  return (
                    <li key={item.category} className="breakdown-item">
                      <div className="breakdown-row">
                        <span>
                          <ExpenseCategoryIcon
                            category={item.category}
                            size={15}
                          />
                          {item.category}
                        </span>
                        <strong>{formatCurrency(item.cents, detail.currency)}</strong>
                      </div>
                      <div className="breakdown-bar" aria-hidden="true">
                        <span style={{ width: `${Math.max(share, 2)}%` }} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="breakdown-empty">
                No verified spending yet. Categories will appear here as the
                ward clerk verifies expenses.
              </p>
            )}
          </section>

          {trail.length > 0 ? (
            <section
              className="panel side-panel audit-panel"
              aria-labelledby="audit-heading"
            >
              <h2 id="audit-heading">Recent activity</h2>
              <ul className="audit-list">
                {trail.map((entry) => (
                  <li key={entry.id} className="audit-item">
                    <span className="audit-dot" aria-hidden="true" />
                    <div>
                      <p>{entry.summary}</p>
                      <span>
                        {entry.actorName} · {formatDateTime(entry.at)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <div className="side-tip">
            <span className="side-tip-icon" aria-hidden="true">
              <ReceiptText size={18} strokeWidth={2.2} />
            </span>
            <div>
              <strong>Every line is backed by proof</strong>
              <p>
                {user.role === "leader"
                  ? "Log each expense with its receipt. The ward clerk verifies it before it counts toward the activity total."
                  : "Open any receipt to inspect it. Submitted expenses count toward the total only after the ward clerk verifies them."}
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

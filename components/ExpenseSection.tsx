"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BadgeCheck,
  Banknote,
  CalendarDays,
  CheckCircle2,
  CircleAlert,
  Download,
  ExternalLink,
  Eye,
  LoaderCircle,
  Paperclip,
  Plus,
  ReceiptText,
  Trash2,
  X,
} from "lucide-react";
import { ExpenseCategoryIcon } from "@/components/categoryMeta";
import { ExpenseForm } from "@/components/ExpenseForm";
import { Modal } from "@/components/Modal";
import { formatBytes, formatCurrency, formatDate } from "@/lib/format";
import {
  canDeleteExpense,
  canLogExpense,
  canReviewExpense,
} from "@/lib/permissions";
import {
  EXPENSE_STATUS_LABELS,
  type ActivityCategory,
  type ActivityStatus,
  type CurrencyCode,
  type Expense,
  type Organization,
  type Role,
} from "@/lib/types";

interface ExpenseSectionProps {
  activityId: string;
  activityName: string;
  activityCategory: ActivityCategory;
  activityStatus: ActivityStatus;
  currency: CurrencyCode;
  expenses: Expense[];
  actor: { id: string; role: Role; organization: Organization | null };
}

export function ExpenseSection({
  activityId,
  activityName,
  activityCategory,
  activityStatus,
  currency,
  expenses,
  actor,
}: ExpenseSectionProps) {
  const router = useRouter();
  const [addOpen, setAddOpen] = useState(false);
  const [previewExpense, setPreviewExpense] = useState<Expense | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Expense | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<Expense | null>(null);
  const [rejectNote, setRejectNote] = useState("");
  const [rejectError, setRejectError] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const activity = { category: activityCategory, status: activityStatus };
  const canLog = canLogExpense(actor, activity);
  const canReview = canReviewExpense(actor, activity);
  const canDelete = (expense: Expense) =>
    canDeleteExpense(actor, activity, expense);

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(null), 4500);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  useEffect(() => {
    if (!actionError) return;
    const timeout = window.setTimeout(() => setActionError(null), 6000);
    return () => window.clearTimeout(timeout);
  }, [actionError]);

  function handleSaved() {
    setAddOpen(false);
    setNotice("Expense logged and submitted for the ward clerk to verify.");
    router.refresh();
  }

  function openDelete(expense: Expense) {
    setDeleteTarget(expense);
    setDeleteError(null);
  }

  function closeDelete() {
    if (deleting) return;
    setDeleteTarget(null);
    setDeleteError(null);
  }

  async function confirmDelete() {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setDeleteError(null);

    try {
      const response = await fetch(`/api/expenses/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const result = (await response.json().catch(() => null)) as
        | { error?: string }
        | null;

      if (!response.ok) {
        throw new Error(result?.error || "Could not delete the expense.");
      }

      const wasReviewed =
        deleteTarget.status !== "submitted" &&
        deleteTarget.status !== "rejected";
      setDeleteTarget(null);
      setNotice(
        wasReviewed
          ? "Expense voided and its receipt removed."
          : "Expense and its receipt were removed.",
      );
      router.refresh();
    } catch (error) {
      setDeleteError(
        error instanceof Error
          ? error.message
          : "Could not delete the expense. Please try again.",
      );
    } finally {
      setDeleting(false);
    }
  }

  async function reviewExpense(
    expense: Expense,
    action: "verify" | "reimburse",
  ) {
    if (reviewingId) return;
    setReviewingId(expense.id);
    setActionError(null);
    setNotice(null);
    try {
      const response = await fetch(`/api/expenses/${expense.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const result = (await response.json().catch(() => null)) as
        | { error?: string }
        | null;
      if (!response.ok) {
        throw new Error(result?.error || "Could not update the expense.");
      }
      setNotice(
        action === "verify"
          ? "Expense verified. It now counts toward the activity total."
          : "Expense marked reimbursed.",
      );
      router.refresh();
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : "Could not update the expense. Please try again.",
      );
    } finally {
      setReviewingId(null);
    }
  }

  function openReject(expense: Expense) {
    setRejectTarget(expense);
    setRejectNote("");
    setRejectError(null);
  }

  function closeReject() {
    if (rejecting) return;
    setRejectTarget(null);
    setRejectError(null);
  }

  async function confirmReject() {
    if (!rejectTarget || rejecting) return;
    if (rejectNote.trim().length < 2) {
      setRejectError("Add a short note explaining why the expense was rejected.");
      return;
    }
    setRejecting(true);
    setRejectError(null);
    try {
      const response = await fetch(`/api/expenses/${rejectTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reject", note: rejectNote.trim() }),
      });
      const result = (await response.json().catch(() => null)) as
        | { error?: string }
        | null;
      if (!response.ok) {
        throw new Error(result?.error || "Could not reject the expense.");
      }
      setRejectTarget(null);
      setNotice("Expense rejected. The leader can see your note.");
      router.refresh();
    } catch (error) {
      setRejectError(
        error instanceof Error
          ? error.message
          : "Could not reject the expense. Please try again.",
      );
    } finally {
      setRejecting(false);
    }
  }

  const previewUrl = previewExpense
    ? `/api/receipts/${previewExpense.receipt.id}`
    : "";

  const pendingCount = expenses.filter(
    (expense) => expense.status === "submitted",
  ).length;

  const logBlockedMessage =
    activityStatus === "planned"
      ? "Expenses can be logged once the bishopric approves this activity's budget."
      : activityStatus === "closed"
        ? "This activity is closed. No more expenses can be logged."
        : null;

  return (
    <section className="expenses-section" aria-labelledby="expenses-heading">
      <div className="expenses-head">
        <div>
          <span className="eyebrow">Activity expenses</span>
          <h2 id="expenses-heading">Logged expenses &amp; receipts</h2>
          <p>
            {expenses.length === 0
              ? "Nothing logged yet — every expense needs a receipt."
              : `${expenses.length} ${
                  expenses.length === 1 ? "expense" : "expenses"
                }, each backed by a receipt on file${
                  pendingCount > 0
                    ? ` · ${pendingCount} awaiting clerk verification`
                    : ""
                }.`}
          </p>
        </div>
        {canLog ? (
          <button
            type="button"
            className="button button-primary"
            onClick={() => setAddOpen(true)}
          >
            <Plus size={17} strokeWidth={2.5} aria-hidden="true" />
            Add expense
          </button>
        ) : logBlockedMessage ? (
          <span className="workflow-chip">{logBlockedMessage}</span>
        ) : null}
      </div>

      {notice ? (
        <div className="alert alert-success" role="status">
          <CheckCircle2 size={17} aria-hidden="true" />
          <span>{notice}</span>
        </div>
      ) : null}
      {actionError ? (
        <div className="alert alert-error" role="alert">
          <CircleAlert size={17} aria-hidden="true" />
          <span>{actionError}</span>
        </div>
      ) : null}

      {expenses.length === 0 ? (
        <div className="empty-board expenses-empty">
          <span className="empty-icon" aria-hidden="true">
            <ReceiptText size={26} strokeWidth={2.1} />
          </span>
          <h3>No expenses logged yet</h3>
          <p>
            {canLog
              ? `Log your first expense for ${activityName}. Attach a photo or PDF of the receipt so the ward clerk has proof of the spend.`
              : logBlockedMessage ??
                "Nothing has been logged for this activity yet."}
          </p>
          {canLog ? (
            <button
              type="button"
              className="button button-primary"
              onClick={() => setAddOpen(true)}
            >
              <Plus size={17} strokeWidth={2.5} aria-hidden="true" />
              Add first expense
            </button>
          ) : null}
        </div>
      ) : (
        <div className="panel expenses-panel">
          <ul className="expense-list">
            {expenses.map((expense) => {
              const busy = reviewingId === expense.id;
              return (
                <li key={expense.id} className="expense-item">
                  <span className="expense-icon" aria-hidden="true">
                    <ExpenseCategoryIcon category={expense.category} size={18} />
                  </span>

                  <div className="expense-copy">
                    <div className="expense-title-row">
                      <h3>{expense.title}</h3>
                      <span className="expense-amount">
                        {formatCurrency(expense.amountCents, currency)}
                      </span>
                    </div>
                    <div className="expense-meta">
                      <span
                        className={`status-pill status-${expense.status}`}
                        data-expense-status={expense.status}
                      >
                        {EXPENSE_STATUS_LABELS[expense.status]}
                      </span>
                      <span className="expense-category-tag">
                        {expense.category}
                      </span>
                      <span>
                        <CalendarDays size={13} aria-hidden="true" />
                        {formatDate(expense.date)}
                      </span>
                      <span
                        className="receipt-chip"
                        title={expense.receipt.fileName}
                      >
                        <Paperclip size={12} aria-hidden="true" />
                        {expense.receipt.fileName}
                      </span>
                    </div>
                    {expense.note ? (
                      <p className="expense-note">{expense.note}</p>
                    ) : null}
                    {expense.status === "rejected" && expense.reviewNote ? (
                      <p className="expense-review-note">
                        <CircleAlert size={13} aria-hidden="true" />
                        <span>
                          <strong>Clerk&apos;s note:</strong> {expense.reviewNote}
                        </span>
                      </p>
                    ) : null}
                  </div>

                  <div className="expense-actions">
                    <button
                      type="button"
                      className="button button-secondary button-small"
                      onClick={() => setPreviewExpense(expense)}
                    >
                      <Eye size={15} aria-hidden="true" />
                      Receipt
                    </button>

                    {canReview &&
                    (expense.status === "submitted" ||
                      expense.status === "rejected") ? (
                      <button
                        type="button"
                        className="button button-primary button-small"
                        onClick={() => reviewExpense(expense, "verify")}
                        disabled={busy}
                        aria-label={`Verify expense ${expense.title}`}
                      >
                        {busy ? (
                          <LoaderCircle size={15} className="spin" aria-hidden="true" />
                        ) : (
                          <BadgeCheck size={15} aria-hidden="true" />
                        )}
                        Verify
                      </button>
                    ) : null}

                    {canReview &&
                    (expense.status === "submitted" ||
                      expense.status === "verified") ? (
                      <button
                        type="button"
                        className="button button-danger-ghost button-small"
                        onClick={() => openReject(expense)}
                        disabled={busy}
                        aria-label={`Reject expense ${expense.title}`}
                      >
                        <X size={15} aria-hidden="true" />
                        Reject
                      </button>
                    ) : null}

                    {canReview && expense.status === "verified" ? (
                      <button
                        type="button"
                        className="button button-secondary button-small"
                        onClick={() => reviewExpense(expense, "reimburse")}
                        disabled={busy}
                        aria-label={`Mark expense ${expense.title} reimbursed`}
                      >
                        {busy ? (
                          <LoaderCircle size={15} className="spin" aria-hidden="true" />
                        ) : (
                          <Banknote size={15} aria-hidden="true" />
                        )}
                        Mark reimbursed
                      </button>
                    ) : null}

                    {canDelete(expense) ? (
                      <button
                        type="button"
                        className="icon-button icon-button-danger"
                        onClick={() => openDelete(expense)}
                        aria-label={`Delete expense ${expense.title}`}
                        title={
                          expense.status === "submitted" ||
                          expense.status === "rejected"
                            ? "Delete expense"
                            : "Void expense"
                        }
                      >
                        <Trash2 size={17} />
                      </button>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Log an expense"
        subtitle="Attach the receipt — it's required before the expense is accepted."
        size="md"
      >
        <ExpenseForm
          activityId={activityId}
          currency={currency}
          onSaved={handleSaved}
          onCancel={() => setAddOpen(false)}
        />
      </Modal>

      <Modal
        open={previewExpense !== null}
        onClose={() => setPreviewExpense(null)}
        title="Receipt"
        subtitle={
          previewExpense
            ? `${previewExpense.title} · ${formatDate(previewExpense.date)}`
            : undefined
        }
        size="preview"
      >
        {previewExpense ? (
          <>
            <div className="receipt-preview-meta">
              <span>
                <strong>{formatCurrency(previewExpense.amountCents, currency)}</strong>
              </span>
              <span className="expense-category-tag">
                {previewExpense.category}
              </span>
              <span>
                {previewExpense.receipt.mimeType === "application/pdf"
                  ? "PDF document"
                  : "Image"}{" "}
                · {formatBytes(previewExpense.receipt.size)}
              </span>
            </div>

            {previewExpense.receipt.mimeType === "application/pdf" ? (
              <iframe
                className="receipt-preview-frame"
                src={previewUrl}
                title={`Receipt for ${previewExpense.title}`}
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                className="receipt-preview-frame"
                src={previewUrl}
                alt={`Receipt for ${previewExpense.title}`}
              />
            )}

            <div className="receipt-preview-actions">
              <span className="receipt-file-info">
                {previewExpense.receipt.fileName} · uploaded{" "}
                {formatDate(previewExpense.receipt.uploadedAt.slice(0, 10))}
              </span>
              <div className="receipt-preview-buttons">
                <a
                  href={previewUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="button button-secondary button-small"
                >
                  <ExternalLink size={15} aria-hidden="true" />
                  Open in new tab
                </a>
                <a
                  href={previewUrl}
                  download={previewExpense.receipt.fileName}
                  className="button button-ghost button-small"
                >
                  <Download size={15} aria-hidden="true" />
                  Download
                </a>
              </div>
            </div>
          </>
        ) : null}
      </Modal>

      <Modal
        open={rejectTarget !== null}
        onClose={closeReject}
        title="Reject expense?"
        subtitle="The leader will see your note and can log the expense again with a clearer receipt."
        size="sm"
      >
        {rejectTarget ? (
          <>
            <p className="confirm-copy">
              Reject <strong>{rejectTarget.title}</strong> (
              {formatCurrency(rejectTarget.amountCents, currency)})? It will
              not count toward the activity total.
            </p>
            <div className="field" style={{ marginTop: "14px" }}>
              <label htmlFor="reject-note">
                Note for the leader <span className="req">*</span>
              </label>
              <textarea
                id="reject-note"
                name="rejectNote"
                className="textarea"
                rows={3}
                value={rejectNote}
                onChange={(event) => {
                  setRejectNote(event.target.value);
                  if (rejectError) setRejectError(null);
                }}
                placeholder="e.g. The receipt photo is too blurry to read the total."
                maxLength={240}
              />
            </div>
            {rejectError ? (
              <div
                className="alert alert-error"
                role="alert"
                style={{ marginTop: "14px", marginBottom: 0 }}
              >
                <CircleAlert size={17} aria-hidden="true" />
                <span>{rejectError}</span>
              </div>
            ) : null}
            <div className="confirm-actions">
              <button
                type="button"
                className="button button-ghost"
                onClick={closeReject}
                disabled={rejecting}
              >
                Cancel
              </button>
              <button
                type="button"
                className="button button-danger"
                onClick={confirmReject}
                disabled={rejecting}
                aria-busy={rejecting}
              >
                {rejecting ? (
                  <>
                    <LoaderCircle size={17} className="spin" aria-hidden="true" />
                    Rejecting…
                  </>
                ) : (
                  <>
                    <X size={16} aria-hidden="true" />
                    Reject expense
                  </>
                )}
              </button>
            </div>
          </>
        ) : null}
      </Modal>

      <Modal
        open={deleteTarget !== null}
        onClose={closeDelete}
        title={
          deleteTarget &&
          deleteTarget.status !== "submitted" &&
          deleteTarget.status !== "rejected"
            ? "Void expense?"
            : "Delete expense?"
        }
        size="sm"
      >
        {deleteTarget ? (
          <>
            <p className="confirm-copy">
              Remove <strong>{deleteTarget.title}</strong> (
              {formatCurrency(deleteTarget.amountCents, currency)}) from{" "}
              {activityName}? Its receipt file will be deleted too. This
              can&apos;t be undone.
            </p>
            {deleteError ? (
              <div
                className="alert alert-error"
                role="alert"
                style={{ marginTop: "16px", marginBottom: 0 }}
              >
                <CircleAlert size={17} aria-hidden="true" />
                <span>{deleteError}</span>
              </div>
            ) : null}
            <div className="confirm-actions">
              <button
                type="button"
                className="button button-ghost"
                onClick={closeDelete}
                disabled={deleting}
              >
                Cancel
              </button>
              <button
                type="button"
                className="button button-danger"
                onClick={confirmDelete}
                disabled={deleting}
                aria-busy={deleting}
              >
                {deleting ? (
                  <>
                    <LoaderCircle size={17} className="spin" aria-hidden="true" />
                    Deleting…
                  </>
                ) : (
                  <>
                    <Trash2 size={16} aria-hidden="true" />
                    Delete expense
                  </>
                )}
              </button>
            </div>
          </>
        ) : null}
      </Modal>
    </section>
  );
}

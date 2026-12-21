"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
} from "react";
import {
  CircleAlert,
  CloudUpload,
  FileText,
  Image as ImageIcon,
  LoaderCircle,
  Plus,
  X,
} from "lucide-react";
import { currencySymbol } from "@/lib/currency";
import { formatBytes, formatCurrency, todayIso } from "@/lib/format";
import {
  ALLOWED_RECEIPT_TYPES,
  EXPENSE_CATEGORIES,
  MAX_RECEIPT_BYTES,
  RECEIPT_ACCEPT,
  type CurrencyCode,
  type ExpenseCategory,
} from "@/lib/types";
import {
  isExpenseCategory,
  isValidDateString,
  parseMoneyToCents,
} from "@/lib/validation";

interface ExpenseFormProps {
  activityId: string;
  currency: CurrencyCode;
  onSaved: () => void;
  onCancel: () => void;
}

interface FormFields {
  title: string;
  amount: string;
  category: ExpenseCategory;
  date: string;
  note: string;
}

type FieldKey = keyof FormFields | "receipt";
type FieldErrors = Partial<Record<FieldKey, string>>;

function isAllowedReceipt(file: File): boolean {
  if ((ALLOWED_RECEIPT_TYPES as readonly string[]).includes(file.type)) {
    return true;
  }
  // Some browsers leave the MIME type empty; the server verifies file bytes.
  return file.type === "" && /\.(jpe?g|png|webp|pdf)$/i.test(file.name);
}

export function ExpenseForm({
  activityId,
  currency,
  onSaved,
  onCancel,
}: ExpenseFormProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const ids: Record<FieldKey, string> = {
    title: `expense-title-${uid}`,
    amount: `expense-amount-${uid}`,
    category: `expense-category-${uid}`,
    date: `expense-date-${uid}`,
    note: `expense-note-${uid}`,
    receipt: `expense-receipt-${uid}`,
  };
  const errorId = (key: FieldKey) => `${ids[key]}-error`;

  const [fields, setFields] = useState<FormFields>({
    title: "",
    amount: "",
    category: "Refreshments",
    date: todayIso(),
    note: "",
  });
  const [receipt, setReceipt] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!receipt || !receipt.type.startsWith("image/")) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(receipt);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [receipt]);

  function updateField<K extends keyof FormFields>(field: K, value: FormFields[K]) {
    setFields((previous) => ({ ...previous, [field]: value }));
    clearError(field);
  }

  function clearError(field: FieldKey) {
    setErrors((previous) => {
      if (!previous[field]) return previous;
      const next = { ...previous };
      delete next[field];
      return next;
    });
    if (formError) setFormError(null);
  }

  function acceptFile(file: File | null): boolean {
    if (!file) return false;

    if (file.size > MAX_RECEIPT_BYTES) {
      setErrors((previous) => ({
        ...previous,
        receipt: "That receipt is larger than 8 MB. Please upload a smaller file.",
      }));
      return false;
    }
    if (!isAllowedReceipt(file)) {
      setErrors((previous) => ({
        ...previous,
        receipt: "Receipts must be a JPG, PNG, WebP, or PDF file.",
      }));
      return false;
    }

    setReceipt(file);
    clearError("receipt");
    return true;
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    if (!acceptFile(file)) {
      event.target.value = "";
    }
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setDragging(false);
    acceptFile(event.dataTransfer.files?.[0] ?? null);
  }

  function removeReceipt() {
    setReceipt(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const nextErrors: FieldErrors = {};
    const title = fields.title.trim();
    const amount = fields.amount.trim();

    if (title.length < 2) {
      nextErrors.title = "Describe the expense in at least 2 characters.";
    }
    const amountCents = parseMoneyToCents(amount);
    if (amountCents === null || amountCents <= 0) {
      nextErrors.amount = `Enter an amount greater than ${formatCurrency(0, currency)}.`;
    }
    if (!isExpenseCategory(fields.category)) {
      nextErrors.category = "Choose a valid expense category.";
    }
    if (!isValidDateString(fields.date)) {
      nextErrors.date = "Choose a valid expense date.";
    }
    if (!receipt) {
      nextErrors.receipt =
        "A receipt is required. Attach a photo or PDF of the receipt to log this expense.";
    } else if (receipt.size > MAX_RECEIPT_BYTES) {
      nextErrors.receipt =
        "That receipt is larger than 8 MB. Please upload a smaller file.";
    } else if (!isAllowedReceipt(receipt)) {
      nextErrors.receipt = "Receipts must be a JPG, PNG, WebP, or PDF file.";
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      const firstInvalid = (Object.keys(nextErrors) as FieldKey[])[0];
      requestAnimationFrame(() => {
        document.getElementById(ids[firstInvalid])?.focus();
      });
      return;
    }

    setSubmitting(true);
    setFormError(null);

    try {
      const body = new FormData();
      body.set("title", title);
      body.set("amount", amount);
      body.set("category", fields.category);
      body.set("date", fields.date);
      body.set("note", fields.note.trim());
      body.set("receipt", receipt as File);

      const response = await fetch(`/api/activities/${activityId}/expenses`, {
        method: "POST",
        body,
      });

      const result = (await response.json().catch(() => null)) as
        | { expense?: { id?: string }; error?: string }
        | null;

      if (!response.ok || !result?.expense?.id) {
        throw new Error(
          result?.error || "Could not log the expense. Please try again.",
        );
      }

      onSaved();
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : "Could not log the expense. Please try again.",
      );
      setSubmitting(false);
    }
  }

  return (
    <form className="modal-form" onSubmit={handleSubmit} noValidate>
      {formError ? (
        <div className="alert alert-error" role="alert">
          <CircleAlert size={17} aria-hidden="true" />
          <span>{formError}</span>
        </div>
      ) : null}

      <div className="form-stack">
        <div className="field">
          <label htmlFor={ids.title}>
            Expense title <span className="req">*</span>
          </label>
          <input
            id={ids.title}
            name="title"
            className="input"
            type="text"
            value={fields.title}
            onChange={(event) => updateField("title", event.target.value)}
            placeholder="e.g. Burgers and buns"
            maxLength={80}
            autoComplete="off"
            autoFocus
            aria-invalid={Boolean(errors.title)}
            aria-describedby={errors.title ? errorId("title") : undefined}
          />
          {errors.title ? (
            <p className="field-error" id={errorId("title")}>
              <CircleAlert size={13} aria-hidden="true" />
              {errors.title}
            </p>
          ) : null}
        </div>

        <div className="field-row">
          <div className="field">
            <label htmlFor={ids.amount}>
              Amount <span className="req">*</span>
            </label>
            <div className="money-wrap">
              <span
                className={`money-prefix ${
                  currencySymbol(currency).length > 1 ? "money-prefix-wide" : ""
                }`}
                aria-hidden="true"
              >
                {currencySymbol(currency)}
              </span>
              <input
                id={ids.amount}
                name="amount"
                className={`input ${
                  currencySymbol(currency).length > 1 ? "input-wide-prefix" : ""
                }`}
                type="text"
                inputMode="decimal"
                value={fields.amount}
                onChange={(event) => updateField("amount", event.target.value)}
                placeholder="0.00"
                autoComplete="off"
                aria-invalid={Boolean(errors.amount)}
                aria-describedby={errors.amount ? errorId("amount") : undefined}
              />
            </div>
            {errors.amount ? (
              <p className="field-error" id={errorId("amount")}>
                <CircleAlert size={13} aria-hidden="true" />
                {errors.amount}
              </p>
            ) : (
              <p className="field-hint">Amount in {currency}.</p>
            )}
          </div>

          <div className="field">
            <label htmlFor={ids.date}>
              Expense date <span className="req">*</span>
            </label>
            <input
              id={ids.date}
              name="date"
              className="input"
              type="date"
              value={fields.date}
              onChange={(event) => updateField("date", event.target.value)}
              aria-invalid={Boolean(errors.date)}
              aria-describedby={errors.date ? errorId("date") : undefined}
            />
            {errors.date ? (
              <p className="field-error" id={errorId("date")}>
                <CircleAlert size={13} aria-hidden="true" />
                {errors.date}
              </p>
            ) : null}
          </div>
        </div>

        <div className="field">
          <label htmlFor={ids.category}>
            Category <span className="req">*</span>
          </label>
          <select
            id={ids.category}
            name="category"
            className="select"
            value={fields.category}
            onChange={(event) =>
              updateField("category", event.target.value as ExpenseCategory)
            }
            aria-invalid={Boolean(errors.category)}
            aria-describedby={errors.category ? errorId("category") : undefined}
          >
            {EXPENSE_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
          {errors.category ? (
            <p className="field-error" id={errorId("category")}>
              <CircleAlert size={13} aria-hidden="true" />
              {errors.category}
            </p>
          ) : null}
        </div>

        <div className="field">
          <label htmlFor={ids.note}>
            Note <span className="optional">Optional</span>
          </label>
          <textarea
            id={ids.note}
            name="note"
            className="textarea"
            value={fields.note}
            onChange={(event) => updateField("note", event.target.value)}
            placeholder="Anything the ward clerk should know about this expense."
            maxLength={240}
            rows={2}
          />
        </div>

        <div className="field">
          <label htmlFor={ids.receipt}>
            Receipt <span className="req">*</span>
          </label>

          {receipt ? (
            <div className="file-chip">
              <span className="file-thumb" aria-hidden="true">
                {previewUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={previewUrl} alt="" />
                ) : receipt.type === "application/pdf" ? (
                  <FileText size={22} />
                ) : (
                  <ImageIcon size={22} />
                )}
              </span>
              <div className="file-meta">
                <strong>{receipt.name}</strong>
                <span>
                  {receipt.type === "application/pdf" ? "PDF" : "Image"} ·{" "}
                  {formatBytes(receipt.size)}
                </span>
              </div>
              <button
                type="button"
                className="icon-button"
                onClick={removeReceipt}
                aria-label="Remove receipt"
                disabled={submitting}
              >
                <X size={17} />
              </button>
            </div>
          ) : (
            <label
              htmlFor={ids.receipt}
              className={`dropzone ${dragging ? "is-dragging" : ""} ${
                errors.receipt ? "is-invalid" : ""
              }`}
              onDragOver={(event) => {
                event.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
            >
              <span className="dropzone-icon" aria-hidden="true">
                <CloudUpload size={22} strokeWidth={2.2} />
              </span>
              <strong>Drop your receipt here, or click to browse</strong>
              <span>JPG, PNG, WebP, or PDF · up to 8 MB</span>
              <input
                ref={fileInputRef}
                id={ids.receipt}
                name="receipt"
                type="file"
                accept={RECEIPT_ACCEPT}
                className="sr-only"
                onChange={handleFileChange}
                aria-invalid={Boolean(errors.receipt)}
                aria-describedby={errors.receipt ? errorId("receipt") : undefined}
              />
            </label>
          )}

          {errors.receipt ? (
            <p className="field-error" id={errorId("receipt")}>
              <CircleAlert size={13} aria-hidden="true" />
              {errors.receipt}
            </p>
          ) : (
            <p className="field-hint">
              No receipt, no expense — the file is stored with this line item
              for the ward clerk.
            </p>
          )}
        </div>
      </div>

      <div className="form-actions">
        <button
          type="button"
          className="button button-ghost"
          onClick={onCancel}
          disabled={submitting}
        >
          Cancel
        </button>
        <button
          type="submit"
          className="button button-primary button-large"
          disabled={submitting}
          aria-busy={submitting}
        >
          {submitting ? (
            <>
              <LoaderCircle size={18} className="spin" aria-hidden="true" />
              Saving…
            </>
          ) : (
            <>
              <Plus size={18} strokeWidth={2.5} aria-hidden="true" />
              Log expense
            </>
          )}
        </button>
      </div>
    </form>
  );
}

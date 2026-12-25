"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CircleAlert,
  LoaderCircle,
  Paperclip,
  ReceiptText,
  Wallet,
} from "lucide-react";
import { currencySymbol } from "@/lib/currency";
import { formatCurrency, todayIso } from "@/lib/format";
import {
  ACTIVITY_CATEGORIES,
  CURRENCIES,
  DEFAULT_CURRENCY,
  type ActivityCategory,
  type CurrencyCode,
  type Organization,
  type Role,
} from "@/lib/types";
import {
  isValidDateString,
  parseMoneyToCents,
} from "@/lib/validation";

export interface AllocationInfo {
  organization: Organization;
  year: number;
  allocatedCents: number | null;
  currency: CurrencyCode;
  remainingToPlanCents: number | null;
}

interface ActivityFormProps {
  actor: { role: Role; organization: Organization | null };
  wardCurrency: CurrencyCode;
  allocations: AllocationInfo[];
}

interface FormFields {
  name: string;
  category: ActivityCategory;
  currency: CurrencyCode;
  budget: string;
  startDate: string;
  endDate: string;
  description: string;
}

type FieldErrors = Partial<Record<keyof FormFields, string>>;

const fieldIds: Record<keyof FormFields, string> = {
  name: "activity-name",
  category: "activity-category",
  currency: "activity-currency",
  budget: "activity-budget",
  startDate: "activity-start-date",
  endDate: "activity-end-date",
  description: "activity-description",
};

export function ActivityForm({
  actor,
  wardCurrency,
  allocations,
}: ActivityFormProps) {
  const router = useRouter();
  const isOrgLeader = actor.role === "leader" && actor.organization !== null;
  const categories: ActivityCategory[] = isOrgLeader
    ? [actor.organization as Organization]
    : [...ACTIVITY_CATEGORIES];
  const [fields, setFields] = useState<FormFields>({
    name: "",
    category: isOrgLeader ? (actor.organization as Organization) : "Ward Activity",
    currency: wardCurrency,
    budget: "",
    startDate: todayIso(),
    endDate: "",
    description: "",
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function updateField<K extends keyof FormFields>(field: K, value: FormFields[K]) {
    setFields((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => {
      if (!previous[field]) return previous;
      const next = { ...previous };
      delete next[field];
      return next;
    });
    if (formError) setFormError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const nextErrors: FieldErrors = {};
    const name = fields.name.trim();
    const budget = fields.budget.trim();

    if (name.length < 2) {
      nextErrors.name = "Give the activity a name of at least 2 characters.";
    }
    const budgetCents = parseMoneyToCents(budget);
    if (budgetCents === null || budgetCents <= 0) {
      nextErrors.budget = `Enter a budget greater than ${formatCurrency(0, fields.currency)}.`;
    } else {
      const allocation = allocations.find(
        (item) => item.organization === fields.category,
      );
      if (
        allocation &&
        allocation.allocatedCents !== null &&
        allocation.remainingToPlanCents !== null &&
        allocation.currency === fields.currency &&
        budgetCents > allocation.remainingToPlanCents
      ) {
        nextErrors.budget = `This would put ${fields.category} over its ${allocation.year} allocation. ${formatCurrency(Math.max(allocation.remainingToPlanCents, 0), allocation.currency)} is left to plan.`;
      }
    }
    if (!isValidDateString(fields.startDate)) {
      nextErrors.startDate = "Choose a valid start date.";
    }
    if (fields.endDate) {
      if (!isValidDateString(fields.endDate)) {
        nextErrors.endDate = "Choose a valid end date, or leave it empty.";
      } else if (fields.startDate && fields.endDate < fields.startDate) {
        nextErrors.endDate = "The end date can't be before the start date.";
      }
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      const firstInvalid = (Object.keys(nextErrors) as (keyof FormFields)[])[0];
      requestAnimationFrame(() => {
        document.getElementById(fieldIds[firstInvalid])?.focus();
      });
      return;
    }

    setSubmitting(true);
    setFormError(null);

    try {
      const response = await fetch("/api/activities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          category: fields.category,
          currency: fields.currency,
          budget,
          startDate: fields.startDate,
          endDate: fields.endDate,
          description: fields.description.trim(),
        }),
      });

      const result = (await response.json().catch(() => null)) as
        | { activity?: { id?: string }; error?: string }
        | null;

      if (!response.ok || !result?.activity?.id) {
        throw new Error(
          result?.error || "Could not create the activity. Please try again.",
        );
      }

      router.push(`/activities/${result.activity.id}`);
      router.refresh();
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : "Could not create the activity. Please try again.",
      );
      setSubmitting(false);
    }
  }

  const selectedAllocation =
    allocations.find((item) => item.organization === fields.category) ?? null;
  const hasAllocation =
    selectedAllocation !== null && selectedAllocation.allocatedCents !== null;

  return (
    <div className="form-layout">
      <form className="panel form-panel" onSubmit={handleSubmit} noValidate>
        <div className="panel-heading">
          <span className="step-chip">Step 1 of 2</span>
          <h2>Set up the activity</h2>
          <p>
            Choose the auxiliary or group, set a budget, and pick a timeframe.
            You&apos;ll attach receipts to individual expenses next.
          </p>
        </div>

        <p className="approval-note">
          New activities start as <strong>Awaiting approval</strong>. The
          bishopric approves the budget before expenses can be logged.
        </p>

        {formError ? (
          <div className="alert alert-error" role="alert">
            <CircleAlert size={17} aria-hidden="true" />
            <span>{formError}</span>
          </div>
        ) : null}

        <div className="form-stack">
          <div className="field">
            <label htmlFor={fieldIds.name}>
              Activity name <span className="req">*</span>
            </label>
            <input
              id={fieldIds.name}
              name="name"
              className="input"
              type="text"
              value={fields.name}
              onChange={(event) => updateField("name", event.target.value)}
              placeholder="e.g. Ward summer picnic"
              maxLength={60}
              autoComplete="off"
              autoFocus
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? "activity-name-error" : undefined}
            />
            {errors.name ? (
              <p className="field-error" id="activity-name-error">
                <CircleAlert size={13} aria-hidden="true" />
                {errors.name}
              </p>
            ) : null}
          </div>

          <div className="field-row field-row-3">
            <div className="field">
              <label htmlFor={fieldIds.category}>
                Auxiliary or group <span className="req">*</span>
              </label>
              <select
                id={fieldIds.category}
                name="category"
                className="select"
                value={fields.category}
                disabled={isOrgLeader}
                onChange={(event) =>
                  updateField("category", event.target.value as ActivityCategory)
                }
              >
                {categories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
              {isOrgLeader ? (
                <p className="field-hint">
                  As {actor.organization} leader, you create activities for
                  your organization.
                </p>
              ) : null}
            </div>

            <div className="field">
              <label htmlFor={fieldIds.currency}>
                Currency <span className="req">*</span>
              </label>
              <select
                id={fieldIds.currency}
                name="currency"
                className="select"
                value={fields.currency}
                onChange={(event) =>
                  updateField("currency", event.target.value as CurrencyCode)
                }
              >
                {CURRENCIES.map((currency) => (
                  <option key={currency.code} value={currency.code}>
                    {currency.code} — {currency.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor={fieldIds.budget}>
                Total budget <span className="req">*</span>
              </label>
              <div className="money-wrap money-wrap-large">
                <span
                  className={`money-prefix ${
                    currencySymbol(fields.currency).length > 1
                      ? "money-prefix-wide"
                      : ""
                  }`}
                  aria-hidden="true"
                >
                  {currencySymbol(fields.currency)}
                </span>
                <input
                  id={fieldIds.budget}
                  name="budget"
                  className={`input ${
                    currencySymbol(fields.currency).length > 1
                      ? "input-wide-prefix"
                      : ""
                  }`}
                  type="text"
                  inputMode="decimal"
                  value={fields.budget}
                  onChange={(event) => updateField("budget", event.target.value)}
                  placeholder="500.00"
                  autoComplete="off"
                  aria-invalid={Boolean(errors.budget)}
                  aria-describedby={errors.budget ? "activity-budget-error" : undefined}
                />
              </div>
              {errors.budget ? (
                <p className="field-error" id="activity-budget-error">
                  <CircleAlert size={13} aria-hidden="true" />
                  {errors.budget}
                </p>
              ) : hasAllocation && selectedAllocation ? (
                selectedAllocation.currency === fields.currency ? (
                  <p className="field-hint" id="activity-allocation-hint">
                    {selectedAllocation.organization} {selectedAllocation.year}{" "}
                    allocation:{" "}
                    {formatCurrency(
                      selectedAllocation.allocatedCents ?? 0,
                      selectedAllocation.currency,
                    )}{" "}
                    ·{" "}
                    {formatCurrency(
                      Math.max(selectedAllocation.remainingToPlanCents ?? 0, 0),
                      selectedAllocation.currency,
                    )}{" "}
                    left to plan.
                  </p>
                ) : (
                  <p className="field-hint" id="activity-allocation-hint">
                    {selectedAllocation.organization}&apos;s{" "}
                    {selectedAllocation.year} allocation is tracked in{" "}
                    {selectedAllocation.currency}; this activity in{" "}
                    {fields.currency} won&apos;t count against it.
                  </p>
                )
              ) : (
                <p className="field-hint">
                  All expenses for this activity use {fields.currency}.
                </p>
              )}
            </div>
          </div>

          <div className="field-row">
            <div className="field">
              <label htmlFor={fieldIds.startDate}>
                Start date <span className="req">*</span>
              </label>
              <input
                id={fieldIds.startDate}
                name="startDate"
                className="input"
                type="date"
                value={fields.startDate}
                onChange={(event) => updateField("startDate", event.target.value)}
                aria-invalid={Boolean(errors.startDate)}
                aria-describedby={errors.startDate ? "activity-start-error" : undefined}
              />
              {errors.startDate ? (
                <p className="field-error" id="activity-start-error">
                  <CircleAlert size={13} aria-hidden="true" />
                  {errors.startDate}
                </p>
              ) : null}
            </div>

            <div className="field">
              <label htmlFor={fieldIds.endDate}>
                End date <span className="optional">Optional</span>
              </label>
              <input
                id={fieldIds.endDate}
                name="endDate"
                className="input"
                type="date"
                value={fields.endDate}
                min={fields.startDate || undefined}
                onChange={(event) => updateField("endDate", event.target.value)}
                aria-invalid={Boolean(errors.endDate)}
                aria-describedby={errors.endDate ? "activity-end-error" : undefined}
              />
              {errors.endDate ? (
                <p className="field-error" id="activity-end-error">
                  <CircleAlert size={13} aria-hidden="true" />
                  {errors.endDate}
                </p>
              ) : (
                <p className="field-hint">Leave empty for an ongoing activity.</p>
              )}
            </div>
          </div>

          <div className="field">
            <label htmlFor={fieldIds.description}>
              Description <span className="optional">Optional</span>
            </label>
            <textarea
              id={fieldIds.description}
              name="description"
              className="textarea"
              value={fields.description}
              onChange={(event) => updateField("description", event.target.value)}
              placeholder="A quick note for the bishopric or ward clerk — the plan, the people, or what the budget covers."
              maxLength={280}
              rows={3}
            />
          </div>
        </div>

        <div className="form-actions">
          <Link href="/" className="button button-ghost">
            Cancel
          </Link>
          <button
            type="submit"
            className="button button-primary button-large"
            disabled={submitting}
            aria-busy={submitting}
          >
            {submitting ? (
              <>
                <LoaderCircle size={18} className="spin" aria-hidden="true" />
                Creating…
              </>
            ) : (
              <>
                Create activity
                <ArrowRight size={18} aria-hidden="true" />
              </>
            )}
          </button>
        </div>
      </form>

      <aside className="form-aside">
        <div className="aside-card">
          <span className="eyebrow eyebrow-light">The one rule</span>
          <h3>
            No receipt,
            <br />
            <em>no expense.</em>
          </h3>
          <p>
            Every expense logged for the activity must include a photo or PDF
            of its receipt, so the bishopric and ward clerk always have proof.
          </p>
          <ul className="rule-list">
            <li>
              <span aria-hidden="true">
                <Wallet size={18} strokeWidth={2.2} />
              </span>
              Set one clear budget for the activity
            </li>
            <li>
              <span aria-hidden="true">
                <ReceiptText size={18} strokeWidth={2.2} />
              </span>
              Log spending as it happens
            </li>
            <li>
              <span aria-hidden="true">
                <Paperclip size={18} strokeWidth={2.2} />
              </span>
              Attach a JPG, PNG, WebP, or PDF up to 8 MB
            </li>
          </ul>
        </div>
        <figure className="aside-photo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/chapel-gathering.jpg"
            alt="A red-brick Latter-day Saint meetinghouse with a white steeple and a red maple tree"
            width={1024}
            height={768}
            loading="lazy"
          />
          <figcaption>
            <strong>Every activity starts with a plan.</strong>
            From a ward picnic to youth camp, Protect Church Funds keeps the budget and the
            receipts in one place.
          </figcaption>
        </figure>
      </aside>
    </div>
  );
}

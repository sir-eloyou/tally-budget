"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  CircleAlert,
  LoaderCircle,
  Save,
  Wallet,
} from "lucide-react";
import { currencySymbol } from "@/lib/currency";
import { formatCurrency } from "@/lib/format";
import type { CurrencyCode, Organization } from "@/lib/types";

export interface AllocationRow {
  organization: Organization;
  allocatedCents: number | null;
  currency: CurrencyCode;
  budgetedCents: number;
  spentCents: number;
  pendingCents: number;
  remainingToPlanCents: number | null;
  activityCount: number;
}

interface AllocationFormProps {
  year: number;
  currency: CurrencyCode;
  rows: AllocationRow[];
  canEdit: boolean;
}

function centsToInput(cents: number | null): string {
  return cents === null ? "" : (cents / 100).toFixed(2);
}

export function AllocationForm({ year, currency, rows, canEdit }: AllocationFormProps) {
  const router = useRouter();
  const [amounts, setAmounts] = useState<Record<string, string>>(() =>
    Object.fromEntries(rows.map((row) => [row.organization, centsToInput(row.allocatedCents)])),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const symbol = currencySymbol(currency);
  const wide = symbol.length > 1;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canEdit || saving) return;
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const response = await fetch("/api/allocations", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ year, amounts }),
      });
      const result = (await response.json().catch(() => null)) as
        | { error?: string }
        | null;
      if (!response.ok) {
        throw new Error(result?.error || "Could not save the allocations.");
      }
      setSaved(true);
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Could not save the allocations. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="allocation-form" onSubmit={handleSubmit} noValidate>
      {error ? (
        <div className="alert alert-error" role="alert">
          <CircleAlert size={17} aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : null}
      {saved ? (
        <div className="alert alert-success" role="status">
          <CheckCircle2 size={17} aria-hidden="true" />
          <span>{year} budget allocations saved.</span>
        </div>
      ) : null}

      <div className="allocation-list">
        {rows.map((row) => {
          const inputValue = amounts[row.organization] ?? "";
          const hasAllocation = row.allocatedCents !== null;
          const remaining = row.remainingToPlanCents;
          const overspent = row.spentCents > (row.allocatedCents ?? 0) && hasAllocation;
          return (
            <section
              key={row.organization}
              className="panel allocation-card"
              aria-label={`${row.organization} allocation`}
            >
              <div className="allocation-head">
                <div>
                  <span className="eyebrow">{year} allocation</span>
                  <h2>{row.organization}</h2>
                </div>
                <span className="allocation-icon" aria-hidden="true">
                  <Wallet size={19} strokeWidth={2.1} />
                </span>
              </div>

              {canEdit ? (
                <div className="field">
                  <label htmlFor={`allocation-${row.organization.replace(/\s+/g, "-").toLowerCase()}`}>
                    Allocated amount ({row.currency})
                  </label>
                  <div className="money-wrap">
                    <span
                      className={`money-prefix ${wide ? "money-prefix-wide" : ""}`}
                      aria-hidden="true"
                    >
                      {symbol}
                    </span>
                    <input
                      id={`allocation-${row.organization.replace(/\s+/g, "-").toLowerCase()}`}
                      name={row.organization}
                      className={`input ${wide ? "input-wide-prefix" : ""}`}
                      type="text"
                      inputMode="decimal"
                      value={inputValue}
                      onChange={(event) => {
                        setAmounts((previous) => ({
                          ...previous,
                          [row.organization]: event.target.value,
                        }));
                        setSaved(false);
                      }}
                      placeholder="Leave empty for no limit"
                      autoComplete="off"
                    />
                  </div>
                  <p className="field-hint">
                    Leave empty to remove the allocation for this organization.
                  </p>
                </div>
              ) : (
                <p className="allocation-readonly-value">
                  {hasAllocation
                    ? formatCurrency(row.allocatedCents ?? 0, row.currency)
                    : "No allocation set"}
                </p>
              )}

              <dl className="allocation-stats">
                <div>
                  <dt>Planned in budgets</dt>
                  <dd>{formatCurrency(row.budgetedCents, row.currency)}</dd>
                </div>
                <div>
                  <dt>Verified spent</dt>
                  <dd className={overspent ? "text-danger" : ""}>
                    {formatCurrency(row.spentCents, row.currency)}
                  </dd>
                </div>
                <div>
                  <dt>Pending verification</dt>
                  <dd>{formatCurrency(row.pendingCents, row.currency)}</dd>
                </div>
                <div>
                  <dt>Left to plan</dt>
                  <dd className={remaining !== null && remaining < 0 ? "text-danger" : ""}>
                    {remaining === null
                      ? "—"
                      : remaining < 0
                        ? `${formatCurrency(-remaining, row.currency)} over`
                        : formatCurrency(remaining, row.currency)}
                  </dd>
                </div>
              </dl>
              <p className="allocation-foot">
                {row.activityCount} {row.activityCount === 1 ? "activity" : "activities"} in {year}
                {hasAllocation && row.currency !== currency
                  ? ` · tracked in ${row.currency}`
                  : ""}
              </p>
            </section>
          );
        })}
      </div>

      {canEdit ? (
        <div className="allocation-actions">
          <p className="field-hint">
            Amounts are in {currency}, the ward currency. Activities in another
            currency aren&apos;t counted against these allocations.
          </p>
          <button
            type="submit"
            className="button button-primary button-large"
            disabled={saving}
            aria-busy={saving}
          >
            {saving ? (
              <>
                <LoaderCircle size={18} className="spin" aria-hidden="true" />
                Saving…
              </>
            ) : (
              <>
                <Save size={18} aria-hidden="true" />
                Save allocations
              </>
            )}
          </button>
        </div>
      ) : null}
    </form>
  );
}

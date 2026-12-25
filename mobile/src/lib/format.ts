import { getCurrency, type CurrencyCode } from "./types";

export function currencySymbol(value: unknown): string {
  return getCurrency(value).symbol;
}

function formatNumber(cents: number, decimals: number): string {
  const value = Math.abs(cents) / 100;
  const fixed = value.toFixed(decimals);
  const [whole, fraction] = fixed.split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return fraction ? `${grouped}.${fraction}` : grouped;
}

export function formatCurrency(
  cents: number,
  currency: CurrencyCode | string | null = "PHP",
): string {
  const meta = getCurrency(currency);
  const value = formatNumber(cents, meta.decimals);
  const last = meta.symbol.slice(-1);
  const gap = /[$€£¥₩₱₹₵₦]/.test(last) ? "" : " ";
  return `${cents < 0 ? "-" : ""}${meta.symbol}${gap}${value}`;
}

export function formatWholeCurrency(
  cents: number,
  currency: CurrencyCode | string | null = "PHP",
): string {
  const meta = getCurrency(currency);
  const value = formatNumber(cents, 0);
  const last = meta.symbol.slice(-1);
  const gap = /[$€£¥₩₱₹₵₦]/.test(last) ? "" : " ";
  return `${cents < 0 ? "-" : ""}${meta.symbol}${gap}${value}`;
}

function parseDateOnly(dateString: string): Date {
  return new Date(`${dateString}T00:00:00.000Z`);
}

export function formatDate(dateString: string): string {
  const date = parseDateOnly(dateString);
  if (Number.isNaN(date.getTime())) return dateString;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function formatDateRange(
  startDate: string,
  endDate: string | null,
): string {
  if (!endDate) return `From ${formatDate(startDate)}`;

  const start = parseDateOnly(startDate);
  const end = parseDateOnly(endDate);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return `${formatDate(startDate)} – ${formatDate(endDate)}`;
  }

  const day = new Intl.DateTimeFormat("en-US", {
    day: "numeric",
    timeZone: "UTC",
  });
  const monthDay = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  const monthDayYear = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });

  if (start.getTime() === end.getTime()) return formatDate(startDate);

  const sameYear = start.getUTCFullYear() === end.getUTCFullYear();
  const sameMonth = sameYear && start.getUTCMonth() === end.getUTCMonth();

  if (sameMonth) {
    return `${monthDay.format(start)} – ${day.format(end)}, ${end.getUTCFullYear()}`;
  }
  if (sameYear) {
    return `${monthDay.format(start)} – ${monthDayYear.format(end)}`;
  }
  return `${formatDate(startDate)} – ${formatDate(endDate)}`;
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatPercent(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "0%";
  if (value > 999) return "999%+";
  return `${Math.round(value)}%`;
}

export function todayIso(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function parseMoneyToCents(value: unknown): number | null {
  if (typeof value !== "string" && typeof value !== "number") return null;

  const text = String(value).replace(/,/g, "").trim();
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(text)) return null;

  const [whole, fraction = ""] = text.split(".");
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  if (!Number.isSafeInteger(cents) || cents > 9_999_999_999) return null;
  return cents;
}

export function isValidDateString(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = parseDateOnly(value);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

import { getCurrency } from "./currency";
import type { CurrencyCode } from "./types";

const formatters = new Map<string, Intl.NumberFormat>();

function numberFormatter(decimals: number): Intl.NumberFormat {
  const key = String(decimals);
  let formatter = formatters.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat("en-US", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
    formatters.set(key, formatter);
  }
  return formatter;
}

export function formatCurrency(
  cents: number,
  currency: CurrencyCode | string | null = "USD",
): string {
  const meta = getCurrency(currency);
  const value = numberFormatter(meta.decimals).format(Math.abs(cents) / 100);
  const last = meta.symbol.slice(-1);
  const gap = /[$€£¥₩₱₹₵₦]/.test(last) ? "" : " ";
  return `${cents < 0 ? "-" : ""}${meta.symbol}${gap}${value}`;
}

export function formatWholeCurrency(
  cents: number,
  currency: CurrencyCode | string | null = "USD",
): string {
  const meta = getCurrency(currency);
  const value = numberFormatter(0).format(Math.round(Math.abs(cents) / 100));
  const last = meta.symbol.slice(-1);
  const gap = /[$€£¥₩₱₹₵₦]/.test(last) ? "" : " ";
  return `${cents < 0 ? "-" : ""}${meta.symbol}${gap}${value}`;
}

export function formatDate(dateString: string): string {
  const date = new Date(`${dateString}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return dateString;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function formatDateRange(startDate: string, endDate: string | null): string {
  if (!endDate) return `From ${formatDate(startDate)}`;

  const start = new Date(`${startDate}T00:00:00.000Z`);
  const end = new Date(`${endDate}T00:00:00.000Z`);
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

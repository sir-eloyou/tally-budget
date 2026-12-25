export const ROLES = ["bishopric", "clerk", "leader", "member"] as const;

export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  bishopric: "Bishopric",
  clerk: "Ward clerk",
  leader: "Organization leader",
  member: "Member",
};

export const ROLE_HINTS: Record<Role, string> = {
  bishopric:
    "Sets organization budget allocations, approves activity budgets, and sees every activity and receipt.",
  clerk:
    "Verifies or rejects receipts, marks expenses reimbursed, closes activities, and manages accounts.",
  leader:
    "Creates activities and logs expenses for their own auxiliary or group only.",
  member:
    "Sees activity names, dates, and descriptions. No budgets, expenses, or receipts.",
};

export const ORGANIZATIONS = [
  "Relief Society",
  "Elders Quorum",
  "Young Women",
  "Young Men",
  "Primary",
  "Sunday School",
] as const;

export type Organization = (typeof ORGANIZATIONS)[number];

export const ACTIVITY_CATEGORIES = [
  "Ward Activity",
  "Relief Society",
  "Elders Quorum",
  "Young Women",
  "Young Men",
  "Primary",
  "Sunday School",
  "Service Project",
  "Other",
] as const;

export type ActivityCategory = (typeof ACTIVITY_CATEGORIES)[number];

export const EXPENSE_CATEGORIES = [
  "Refreshments",
  "Supplies",
  "Facility",
  "Transportation",
  "Program",
  "Other",
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export const ACTIVITY_STATUSES = ["planned", "approved", "closed"] as const;

export type ActivityStatus = (typeof ACTIVITY_STATUSES)[number];

export const ACTIVITY_STATUS_LABELS: Record<ActivityStatus, string> = {
  planned: "Awaiting approval",
  approved: "Approved",
  closed: "Closed",
};

export const EXPENSE_STATUSES = [
  "submitted",
  "verified",
  "rejected",
  "reimbursed",
] as const;

export type ExpenseStatus = (typeof EXPENSE_STATUSES)[number];

export const EXPENSE_STATUS_LABELS: Record<ExpenseStatus, string> = {
  submitted: "Submitted",
  verified: "Verified",
  rejected: "Rejected",
  reimbursed: "Reimbursed",
};

export const CURRENCIES = [
  { code: "USD", name: "US Dollar", symbol: "$", decimals: 2 },
  { code: "CAD", name: "Canadian Dollar", symbol: "CA$", decimals: 2 },
  { code: "MXN", name: "Mexican Peso", symbol: "MX$", decimals: 2 },
  { code: "BRL", name: "Brazilian Real", symbol: "R$", decimals: 2 },
  { code: "GBP", name: "British Pound", symbol: "£", decimals: 2 },
  { code: "EUR", name: "Euro", symbol: "€", decimals: 2 },
  { code: "CHF", name: "Swiss Franc", symbol: "CHF", decimals: 2 },
  { code: "SEK", name: "Swedish Krona", symbol: "kr", decimals: 2 },
  { code: "PLN", name: "Polish Zloty", symbol: "zł", decimals: 2 },
  { code: "ZAR", name: "South African Rand", symbol: "R", decimals: 2 },
  { code: "GHS", name: "Ghanaian Cedi", symbol: "GH₵", decimals: 2 },
  { code: "NGN", name: "Nigerian Naira", symbol: "₦", decimals: 2 },
  { code: "KES", name: "Kenyan Shilling", symbol: "KSh", decimals: 2 },
  { code: "AUD", name: "Australian Dollar", symbol: "A$", decimals: 2 },
  { code: "NZD", name: "New Zealand Dollar", symbol: "NZ$", decimals: 2 },
  { code: "JPY", name: "Japanese Yen", symbol: "¥", decimals: 0 },
  { code: "KRW", name: "South Korean Won", symbol: "₩", decimals: 0 },
  { code: "PHP", name: "Philippine Peso", symbol: "₱", decimals: 2 },
  { code: "INR", name: "Indian Rupee", symbol: "₹", decimals: 2 },
  { code: "TWD", name: "New Taiwan Dollar", symbol: "NT$", decimals: 2 },
  { code: "HKD", name: "Hong Kong Dollar", symbol: "HK$", decimals: 2 },
  { code: "SGD", name: "Singapore Dollar", symbol: "S$", decimals: 2 },
  { code: "CNY", name: "Chinese Yuan", symbol: "CN¥", decimals: 2 },
] as const;

export type CurrencyCode = (typeof CURRENCIES)[number]["code"];

export const DEFAULT_CURRENCY: CurrencyCode = "PHP";

export const MAX_RECEIPT_BYTES = 8 * 1024 * 1024;

export const ALLOWED_RECEIPT_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
] as const;

export function isCurrencyCode(value: unknown): value is CurrencyCode {
  return (
    typeof value === "string" &&
    CURRENCIES.some((currency) => currency.code === value)
  );
}

export function getCurrency(value: unknown) {
  const code = isCurrencyCode(value) ? value : DEFAULT_CURRENCY;
  return (
    CURRENCIES.find((currency) => currency.code === code) ?? CURRENCIES[0]
  );
}

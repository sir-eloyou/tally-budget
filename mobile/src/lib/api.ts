import type {
  ActivityCategory,
  ActivityStatus,
  CurrencyCode,
  ExpenseCategory,
  ExpenseStatus,
  Organization,
  Role,
} from "./types";

export type {
  ActivityCategory,
  ActivityStatus,
  CurrencyCode,
  ExpenseCategory,
  ExpenseStatus,
  Organization,
  Role,
} from "./types";

export interface MobileUser {
  id: string;
  wardId: string;
  name: string;
  email: string;
  role: Role;
  organization: string | null;
  active: boolean;
  createdAt: string;
}

export interface Ward {
  id: string;
  name: string;
  currency: string;
  createdAt: string;
}

export interface Capabilities {
  isLeadership: boolean;
  canViewFinancials: boolean;
  canManageTeam: boolean;
  canSetAllocations: boolean;
  canApproveActivity: boolean;
  canCloseActivity: boolean;
  canReviewExpenses: boolean;
}

export interface BootstrapInfo {
  needsSetup: boolean;
  supabaseConfigured: boolean;
  defaultCurrency: string;
}

export interface LoginResult {
  token: string;
  expiresAt: string;
  user: MobileUser;
  ward: Ward | null;
}

export interface MeResult {
  user: MobileUser;
  ward: Ward | null;
  capabilities: Capabilities;
}

export interface Receipt {
  id: string;
  fileName: string;
  mimeType: string;
  size: number;
  uploadedAt: string;
}

export interface Expense {
  id: string;
  activityId: string;
  title: string;
  amountCents: number;
  category: ExpenseCategory;
  date: string;
  note: string;
  receipt: Receipt;
  createdBy: string;
  status: ExpenseStatus;
  reviewedBy: string | null;
  reviewedAt: string | null;
  reviewNote: string;
  createdAt: string;
}

export interface ActivityBase {
  id: string;
  wardId: string;
  name: string;
  description: string;
  category: ActivityCategory;
  startDate: string;
  endDate: string | null;
  createdBy: string;
  status: ActivityStatus;
  createdAt: string;
}

export interface ActivitySummary extends ActivityBase {
  currency: CurrencyCode;
  budgetCents: number;
  spentCents: number;
  pendingCents: number;
  remainingCents: number;
  percentUsed: number;
  expenseCount: number;
  receiptCount: number;
}

export type MemberActivity = ActivityBase & { currency?: never };

export type ActivityListItem = ActivitySummary | MemberActivity;

export function hasFinancials(
  activity: ActivityListItem | ActivitySummary,
): activity is ActivitySummary {
  return typeof (activity as ActivitySummary).budgetCents === "number";
}

export interface ActivityDetail extends ActivitySummary {
  expenses: Expense[];
}

export interface AuditEntry {
  id: string;
  at: string;
  actorId: string;
  actorName: string;
  actorRole: Role | "system";
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
}

export interface FinancialPermissions {
  canViewFinancials: boolean;
  canLogExpense: boolean;
  canDeleteActivity: boolean;
  canApproveActivity: boolean;
  canCloseActivity: boolean;
  canReviewExpense: boolean;
}

export interface HiddenPermissions {
  canViewFinancials: false;
  canLogExpense: false;
  canDeleteActivity: false;
  canApproveActivity: false;
  canCloseActivity: false;
  canReviewExpense: false;
}

export type ActivityDetailResponse =
  | {
      activity: ActivityDetail;
      audit: AuditEntry[];
      financialsHidden: false;
      permissions: FinancialPermissions;
    }
  | {
      activity: MemberActivity;
      audit: AuditEntry[];
      financialsHidden: true;
      permissions: HiddenPermissions;
    };

export interface CurrencyTotals {
  currency: CurrencyCode;
  budgetCents: number;
  spentCents: number;
  pendingCents: number;
  remainingCents: number;
  receiptCount: number;
  activityCount: number;
}

export interface OrgBudgetSummary {
  organization: Organization;
  year: number;
  allocatedCents: number | null;
  currency: CurrencyCode;
  budgetedCents: number;
  spentCents: number;
  pendingCents: number;
  remainingToPlanCents: number | null;
  activityCount: number;
}

export interface ActivitiesResponse {
  activities: ActivityListItem[];
  totals: CurrencyTotals[];
  year: number;
  wardCurrency: CurrencyCode;
  budgetSummaries: OrgBudgetSummary[];
  permissions: {
    canViewFinancials: boolean;
    canManageTeam: boolean;
    canSetAllocations: boolean;
    canViewBudget: boolean;
    canCreateActivity: boolean;
  };
}

export interface AllocationsResponse {
  year: number;
  currency: CurrencyCode;
  summaries: OrgBudgetSummary[];
  allocations: {
    id: string;
    wardId: string;
    year: number;
    organization: Organization;
    amountCents: number;
    currency: CurrencyCode;
    updatedBy: string;
    updatedAt: string;
  }[];
  canEdit: boolean;
}

export interface PendingInvite {
  id: string;
  email: string;
  role: Role;
  organization: Organization | null;
  createdAt: string;
  expiresAt: string;
}

export interface InviteCreated {
  id: string;
  email: string;
  role: Role;
  organization: Organization | null;
  expiresAt: string;
  token: string;
}

export interface CreateActivityInput {
  name: string;
  description: string;
  category: ActivityCategory;
  currency: CurrencyCode;
  budget: string;
  startDate: string;
  endDate: string;
}

export interface CreateExpenseInput {
  title: string;
  amount: string;
  category: ExpenseCategory;
  date: string;
  note: string;
  receipt: {
    uri: string;
    name: string;
    type: string;
    file?: File | null;
  };
}

// Points at the deployed web/API by default. Override EXPO_PUBLIC_API_URL to
// use a local server (for example http://localhost:3000 or http://10.0.2.2:3000
// on an Android emulator) during development.
const DEFAULT_API_URL = "https://protect-church-funds.vercel.app";

export const API_BASE_URL = (
  process.env.EXPO_PUBLIC_API_URL?.trim() || DEFAULT_API_URL
).replace(/\/+$/, "");

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

interface RequestOptions {
  method?: string;
  token?: string;
  json?: unknown;
  form?: FormData;
  signal?: AbortSignal;
}

async function request<T>(
  path: string,
  { method = "GET", token, json, form, signal }: RequestOptions = {},
): Promise<T> {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  let body: BodyInit | undefined;
  if (json !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(json);
  } else if (form) {
    body = form;
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body,
      signal,
    });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") throw error;
    throw new ApiError(
      "Could not reach the server. Check your connection and the API address.",
      0,
    );
  }

  const data = (await response.json().catch(() => null)) as
    | (T & { error?: string; code?: string })
    | null;

  if (!response.ok) {
    throw new ApiError(
      data?.error || "Something went wrong. Please try again.",
      response.status,
      data?.code,
    );
  }
  if (!data) {
    throw new ApiError(
      "The server sent an unexpected response.",
      response.status,
    );
  }
  return data;
}

export function fetchBootstrap(): Promise<BootstrapInfo> {
  return request<BootstrapInfo>("/api/mobile/bootstrap");
}

export function loginWithPassword(
  email: string,
  password: string,
): Promise<LoginResult> {
  return request<LoginResult>("/api/mobile/auth/login", {
    method: "POST",
    json: { email: email.trim().toLowerCase(), password },
  });
}

export function fetchMe(token: string): Promise<MeResult> {
  return request<MeResult>("/api/me", { token });
}

export async function logoutToken(token: string): Promise<void> {
  await request<{ ok: boolean }>("/api/mobile/auth/logout", {
    method: "POST",
    token,
  });
}

export function fetchActivities(
  token: string,
  signal?: AbortSignal,
): Promise<ActivitiesResponse> {
  return request<ActivitiesResponse>("/api/activities", { token, signal });
}

export function fetchActivity(
  token: string,
  id: string,
  signal?: AbortSignal,
): Promise<ActivityDetailResponse> {
  return request<ActivityDetailResponse>(`/api/activities/${id}`, {
    token,
    signal,
  });
}

export function createActivity(
  token: string,
  input: CreateActivityInput,
): Promise<{ activity: ActivitySummary }> {
  return request<{ activity: ActivitySummary }>("/api/activities", {
    method: "POST",
    token,
    json: input,
  });
}

export function updateActivity(
  token: string,
  id: string,
  action: "approve" | "close",
): Promise<{ activity: ActivitySummary }> {
  return request<{ activity: ActivitySummary }>(`/api/activities/${id}`, {
    method: "PATCH",
    token,
    json: { action },
  });
}

export async function deleteActivity(token: string, id: string): Promise<void> {
  await request<{ ok: boolean }>(`/api/activities/${id}`, {
    method: "DELETE",
    token,
  });
}

export function createExpense(
  token: string,
  activityId: string,
  input: CreateExpenseInput,
): Promise<{ expense: Expense }> {
  const form = new FormData();
  form.append("title", input.title);
  form.append("amount", input.amount);
  form.append("category", input.category);
  form.append("date", input.date);
  form.append("note", input.note);

  const { receipt } = input;
  if (receipt.file) {
    form.append("receipt", receipt.file, receipt.name);
  } else {
    // React Native's FormData accepts { uri, name, type } for local files.
    form.append("receipt", {
      uri: receipt.uri,
      name: receipt.name,
      type: receipt.type,
    } as unknown as Blob);
  }

  return request<{ expense: Expense }>(
    `/api/activities/${activityId}/expenses`,
    { method: "POST", token, form },
  );
}

export function reviewExpense(
  token: string,
  id: string,
  action: "verify" | "reject" | "reimburse",
  note?: string,
): Promise<{ expense: Expense }> {
  return request<{ expense: Expense }>(`/api/expenses/${id}`, {
    method: "PATCH",
    token,
    json: { action, note },
  });
}

export async function deleteExpense(token: string, id: string): Promise<void> {
  await request<{ ok: boolean }>(`/api/expenses/${id}`, {
    method: "DELETE",
    token,
  });
}

export function fetchAllocations(
  token: string,
  year?: number,
  signal?: AbortSignal,
): Promise<AllocationsResponse> {
  const query = year ? `?year=${year}` : "";
  return request<AllocationsResponse>(`/api/allocations${query}`, {
    token,
    signal,
  });
}

export function saveAllocations(
  token: string,
  year: number,
  amounts: Partial<Record<Organization, string>>,
): Promise<{ ok: boolean; year: number }> {
  return request<{ ok: boolean; year: number }>("/api/allocations", {
    method: "PUT",
    token,
    json: { year, amounts },
  });
}

export function fetchUsers(token: string): Promise<{ users: MobileUser[] }> {
  return request<{ users: MobileUser[] }>("/api/users", { token });
}

export function updateUser(
  token: string,
  id: string,
  patch: {
    role?: Role;
    organization?: Organization | null;
    active?: boolean;
  },
): Promise<{ user: MobileUser }> {
  return request<{ user: MobileUser }>(`/api/users/${id}`, {
    method: "PATCH",
    token,
    json: patch,
  });
}

export function fetchInvites(
  token: string,
): Promise<{ invites: PendingInvite[] }> {
  return request<{ invites: PendingInvite[] }>("/api/invites", { token });
}

export function createInvite(
  token: string,
  input: { email: string; role: Role; organization?: Organization },
): Promise<{ invite: InviteCreated }> {
  return request<{ invite: InviteCreated }>("/api/invites", {
    method: "POST",
    token,
    json: input,
  });
}

export async function revokeInvite(token: string, id: string): Promise<void> {
  await request<{ ok: boolean }>(`/api/invites/${id}`, {
    method: "DELETE",
    token,
  });
}

export function receiptUrl(receiptId: string): string {
  return `${API_BASE_URL}/api/receipts/${receiptId}`;
}

export function receiptHeaders(token: string): Record<string, string> {
  return { Authorization: `Bearer ${token}` };
}

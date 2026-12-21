import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { authorizeApi, jsonError, readJsonObject } from "@/lib/api";
import { currentYear } from "@/lib/budget";
import { mutateDb } from "@/lib/db";
import { formatCurrency } from "@/lib/format";
import { canSetAllocations } from "@/lib/permissions";
import {
  ORGANIZATIONS,
  type BudgetAllocation,
  type CurrencyCode,
} from "@/lib/types";
import { parseMoneyToCents } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PUT(request: Request) {
  const auth = await authorizeApi(request);
  if (!auth.user) return auth.response;
  const actor = auth.user;

  if (!canSetAllocations(actor)) {
    return jsonError("Only the bishopric can set budget allocations.", 403);
  }

  const body = await readJsonObject(request);
  if (!body) return jsonError("Invalid request body.", 400);

  const year = body.year === undefined ? currentYear() : body.year;
  if (
    typeof year !== "number" ||
    !Number.isInteger(year) ||
    year < 2000 ||
    year > 2100
  ) {
    return jsonError("Choose a valid budget year.", 400);
  }
  const amounts = body.amounts;
  if (!amounts || typeof amounts !== "object" || Array.isArray(amounts)) {
    return jsonError("Invalid budget amounts.", 400);
  }
  const amountMap = amounts as Record<string, unknown>;

  const parsed: { organization: (typeof ORGANIZATIONS)[number]; cents: number | null }[] = [];
  for (const organization of ORGANIZATIONS) {
    const raw = amountMap[organization];
    if (raw === undefined || raw === null || String(raw).trim() === "") {
      parsed.push({ organization, cents: null });
      continue;
    }
    const cents = parseMoneyToCents(raw);
    if (cents === null || cents <= 0) {
      return jsonError(
        `Enter a valid ${organization} allocation greater than 0, or leave it empty.`,
        400,
      );
    }
    parsed.push({ organization, cents });
  }

  const now = new Date().toISOString();
  const saved = await mutateDb((db) => {
    const ward = db.wards.find((item) => item.id === actor.wardId);
    if (!ward) return { error: "Set up the ward before adding budget allocations." };
    const currency: CurrencyCode = ward.currency ?? "PHP";
    const changes: string[] = [];

    for (const item of parsed) {
      const existing = db.allocations.find(
        (allocation) =>
          allocation.wardId === actor.wardId &&
          allocation.year === year &&
          allocation.organization === item.organization,
      );

      if (item.cents === null) {
        if (existing) {
          db.allocations = db.allocations.filter(
            (allocation) => allocation.id !== existing.id,
          );
          db.audit.push({
            id: randomUUID(),
            at: now,
            actorId: actor.id,
            actorName: actor.name,
            actorRole: actor.role,
            action: "allocation.clear",
            entityType: "allocation",
            entityId: existing.id,
            summary: `Removed the ${year} budget allocation for ${item.organization}`,
          });
        }
        continue;
      }

      if (existing) {
        if (existing.amountCents !== item.cents) {
          changes.push(
            `${item.organization} to ${formatCurrency(item.cents, currency)}`,
          );
          existing.amountCents = item.cents;
          existing.currency = currency;
          existing.wardId = actor.wardId;
          existing.updatedBy = actor.id;
          existing.updatedAt = now;
          db.audit.push({
            id: randomUUID(),
            at: now,
            actorId: actor.id,
            actorName: actor.name,
            actorRole: actor.role,
            action: "allocation.update",
            entityType: "allocation",
            entityId: existing.id,
            summary: `Set the ${year} ${item.organization} allocation to ${formatCurrency(item.cents, currency)}`,
          });
        }
      } else {
        const allocation: BudgetAllocation = {
          id: randomUUID(),
          wardId: actor.wardId,
          year,
          organization: item.organization,
          amountCents: item.cents,
          currency,
          updatedBy: actor.id,
          updatedAt: now,
        };
        db.allocations.push(allocation);
        db.audit.push({
          id: randomUUID(),
          at: now,
          actorId: actor.id,
          actorName: actor.name,
          actorRole: actor.role,
          action: "allocation.create",
          entityType: "allocation",
          entityId: allocation.id,
          summary: `Set the ${year} ${item.organization} allocation to ${formatCurrency(item.cents, currency)}`,
        });
      }
    }

    return { ok: true, year };
  });

  if ("error" in saved) {
    return jsonError(saved.error ?? "Could not save allocations.", 400);
  }
  return NextResponse.json({ ok: true, year: saved.year });
}

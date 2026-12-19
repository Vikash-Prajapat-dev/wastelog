import type { Prisma, Role } from "@prisma/client";

import { ApiError } from "@/lib/api";
import { db } from "@/lib/db";
import type { CurrentUser } from "@/lib/session";
import type { RollupEntry } from "@/lib/totals";

export const ENTRY_ROLES: readonly Role[] = ["WARD", "OFFICER", "ADMIN"];

/**
 * The ward a request is limited to. Ward staff are pinned to their own ward;
 * officers and admins may name one, or none for all wards.
 */
export function scopeWard(user: CurrentUser, requested?: string | null): string | undefined {
  if (user.role !== "WARD") return requested || undefined;
  if (!user.wardId || (requested && requested !== user.wardId)) {
    throw new ApiError(403, "FORBIDDEN", "You can only use your own ward");
  }
  return user.wardId;
}

const entryInclude = {
  category: true,
  ward: { select: { id: true, name: true } },
  enteredBy: { select: { name: true } },
  correctedBy: { select: { id: true } },
} satisfies Prisma.WasteEntryInclude;

export type EntryRow = Prisma.WasteEntryGetPayload<{ include: typeof entryInclude }>;

/** Includes corrected entries: screens show them, totals drop them. */
export function findEntries(range: { from: Date; to: Date }, wardId?: string): Promise<EntryRow[]> {
  return db.wasteEntry.findMany({
    where: { at: { gte: range.from, lt: range.to }, ...(wardId ? { wardId } : {}) },
    include: entryInclude,
    orderBy: [{ at: "desc" }, { createdAt: "desc" }],
  });
}

export function toRollup(row: EntryRow): RollupEntry {
  return {
    id: row.id,
    category: row.category.code,
    grams: row.grams,
    bags: row.bags,
    at: row.at,
    correctsEntryId: row.correctsEntryId,
  };
}

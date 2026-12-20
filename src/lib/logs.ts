// Reads for the pick-up, incident and training screens and their API routes.
import { db } from "@/lib/db";
import { reconcile, type CollectedCategory } from "@/lib/pickups";
import { current, recordStatus } from "@/lib/records";
import { STORED_CATEGORIES } from "@/lib/storage";
import type { RollupEntry } from "@/lib/totals";

const correctedBy = { select: { id: true } } as const;

/** Every manifest, newest first; standing ones carry the logged-against-collected figures. */
export async function findPickups() {
  const rows = await db.pickup.findMany({
    include: {
      lines: { include: { category: true } },
      signedBy: { select: { name: true } },
      correctedBy,
    },
    orderBy: [{ dateTime: "desc" }, { createdAt: "desc" }],
  });
  const standing = current(rows).map((row) => ({
    id: row.id,
    at: row.dateTime,
    lines: row.lines.map((line) => ({ category: line.category.code, grams: line.gramsCollected })),
  }));
  // A year is thousands of entries, so codes are looked up here rather than joined per row.
  const codes = new Map(
    (await db.category.findMany({ where: { code: { in: [...STORED_CATEGORIES] } } })).map(
      (category) => [category.id, category.code],
    ),
  );
  const entries = standing.length
    ? await db.wasteEntry.findMany({
        where: { categoryId: { in: [...codes.keys()] } },
        select: { id: true, grams: true, bags: true, at: true, correctsEntryId: true, categoryId: true },
      })
    : [];
  const rollup: RollupEntry[] = entries.map((entry) => ({ ...entry, category: codes.get(entry.categoryId)! }));
  const figures = reconcile(standing, rollup);

  return rows.map((row) => ({
    ...row,
    status: recordStatus(row),
    reconciliation: figures.get(row.id) ?? null,
    weights: Object.fromEntries(
      row.lines.map((line) => [line.category.code, line.gramsCollected]),
    ) as Partial<Record<CollectedCategory, number>>,
  }));
}

export type PickupRow = Awaited<ReturnType<typeof findPickups>>[number];

/** Pass a ward to see only that ward's incidents. */
export async function findIncidents(wardId?: string) {
  const rows = await db.incident.findMany({
    where: wardId ? { wardId } : {},
    include: { ward: { select: { name: true } }, reportedBy: { select: { name: true } }, correctedBy },
    orderBy: [{ at: "desc" }, { createdAt: "desc" }],
    take: 100,
  });
  return rows.map((row) => ({ ...row, status: recordStatus(row) }));
}

export async function findTrainings() {
  const rows = await db.training.findMany({
    include: { correctedBy },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    take: 100,
  });
  return rows.map((row) => ({ ...row, status: recordStatus(row) }));
}

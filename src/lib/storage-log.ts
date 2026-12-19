import { db } from "@/lib/db";
import { STORED_CATEGORIES, latestSnapshots, storageFlag } from "@/lib/storage";
import { effectiveEntries, istDate, istDayRange } from "@/lib/totals";

const DAY_MS = 86_400_000;
export const STORAGE_HISTORY_DAYS = 14;

export async function storageLimitHours(): Promise<number> {
  const hospital = await db.hospital.findFirst({ select: { settings: true } });
  const settings = hospital?.settings as { storageLimitHours?: number } | undefined;
  return settings?.storageLimitHours ?? 48;
}

/** Recent day-end records, each flagged if some of the waste is past the limit. */
export async function storageLog(now = new Date()) {
  const since = istDate(new Date(now.getTime() - (STORAGE_HISTORY_DAYS - 1) * DAY_MS));
  const limitHours = await storageLimitHours();
  const rows = await db.storageSnapshot.findMany({
    where: { date: { gte: new Date(`${since}T00:00:00Z`) } },
    include: { category: true, recordedBy: { select: { name: true } } },
  });
  const entries = await db.wasteEntry.findMany({
    where: {
      at: { gte: new Date(istDayRange(since).to.getTime() - limitHours * 3_600_000) },
      category: { code: { in: [...STORED_CATEGORIES] } },
    },
    select: { id: true, categoryId: true, grams: true, bags: true, at: true, correctsEntryId: true },
  });
  // Category is matched by id below; the roll-up type only needs some code here.
  const generated = effectiveEntries(entries.map((entry) => ({ ...entry, category: "YELLOW" as const })));

  return {
    limitHours,
    rows: latestSnapshots(rows)
      .sort((a, b) => b.date.getTime() - a.date.getTime() || a.category.code.localeCompare(b.category.code))
      .map((row) => {
        const date = row.date.toISOString().slice(0, 10);
        return {
          ...row,
          day: date,
          ...storageFlag(
            date,
            row.gramsStored,
            generated.filter((entry) => entry.categoryId === row.categoryId),
            limitHours,
          ),
        };
      }),
  };
}

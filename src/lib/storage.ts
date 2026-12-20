import { istDayRange } from "./totals";

/** Differences up to this are put down to the two scales, not to old waste. */
export const TOLERANCE_GRAMS = 500;

/** The 48 hour rule is about bio-medical waste, so general waste is not stored here. */
export const STORED_CATEGORIES = ["YELLOW", "RED", "WHITE", "BLUE"] as const;
export type StoredCategory = (typeof STORED_CATEGORIES)[number];

/**
 * Assumes the oldest waste leaves first. Then anything on site beyond what was
 * logged within the last `limitHours` must have been stored longer than that.
 */
export function storageFlag(
  date: string,
  gramsStored: number,
  generated: ReadonlyArray<{ at: Date; grams: number }>,
  limitHours: number,
): { overdue: boolean; overdueGrams: number } {
  const end = istDayRange(date).to.getTime();
  const start = end - limitHours * 3_600_000;
  const recent = generated.reduce(
    (sum, item) => (item.at.getTime() >= start && item.at.getTime() < end ? sum + item.grams : sum),
    0,
  );
  const excess = gramsStored - recent;
  const overdue = excess > TOLERANCE_GRAMS;
  return { overdue, overdueGrams: overdue ? excess : 0 };
}

/** Storage records are never edited; a newer one for the same day replaces the older. */
export function latestSnapshots<T extends { date: Date; categoryId: string; createdAt: Date }>(
  rows: readonly T[],
): T[] {
  const latest = new Map<string, T>();
  for (const row of rows) {
    const key = `${row.date.getTime()}:${row.categoryId}`;
    const current = latest.get(key);
    if (!current || row.createdAt > current.createdAt) latest.set(key, row);
  }
  return [...latest.values()];
}

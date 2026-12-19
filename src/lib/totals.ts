// Pure roll-ups over waste entries. Everything is summed in whole grams and
// dates are always Asia/Kolkata. Safe to use in the browser.

export const CATEGORY_CODES = ["YELLOW", "RED", "WHITE", "BLUE", "GENERAL"] as const;
export type CategoryCode = (typeof CATEGORY_CODES)[number];

export const SHIFTS = ["MORNING", "EVENING", "NIGHT"] as const;
export type Shift = (typeof SHIFTS)[number];

export interface RollupEntry {
  id: string;
  category: CategoryCode;
  grams: number;
  bags: number;
  at: Date;
  correctsEntryId: string | null;
}

export type CategoryTotals = Record<CategoryCode, { grams: number; bags: number }>;

const HOUR_MS = 3_600_000;
// India has no daylight saving, so the offset is fixed.
const IST_OFFSET_MS = 5.5 * HOUR_MS;
const SHIFT_HOURS = 8;
const SHIFT_START: Record<Shift, number> = { MORNING: 6, EVENING: 14, NIGHT: 22 };

export function istDate(at: Date): string {
  return new Date(at.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

function istMidnight(date: string): number {
  return Date.parse(`${date}T00:00:00+05:30`);
}

/** `from` is included, `to` is not. */
export function istDayRange(date: string) {
  const from = istMidnight(date);
  return { from: new Date(from), to: new Date(from + 24 * HOUR_MS) };
}

export function shiftRange(date: string, shift: Shift) {
  const from = istMidnight(date) + SHIFT_START[shift] * HOUR_MS;
  return { from: new Date(from), to: new Date(from + SHIFT_HOURS * HOUR_MS) };
}

/** The night shift belongs to the date it starts on. */
export function shiftOf(at: Date): { shift: Shift; date: string } {
  // Counting from 06:00 makes every shift fall inside a single "day".
  const fromSix = new Date(at.getTime() + IST_OFFSET_MS - SHIFT_START.MORNING * HOUR_MS);
  const shift = SHIFTS[Math.floor(fromSix.getUTCHours() / SHIFT_HOURS)] ?? "NIGHT";
  return { shift, date: fromSix.toISOString().slice(0, 10) };
}

/** Drops every entry that a later entry corrects. */
export function effectiveEntries<T extends RollupEntry>(entries: readonly T[]): T[] {
  const replaced = new Set(entries.map((entry) => entry.correctsEntryId));
  return entries.filter((entry) => !replaced.has(entry.id));
}

function emptyTotals(): CategoryTotals {
  return Object.fromEntries(CATEGORY_CODES.map((code) => [code, { grams: 0, bags: 0 }])) as CategoryTotals;
}

export function totalsByCategory(entries: readonly RollupEntry[]): CategoryTotals {
  const totals = emptyTotals();
  for (const entry of effectiveEntries(entries)) {
    totals[entry.category].grams += entry.grams;
    totals[entry.category].bags += entry.bags;
  }
  return totals;
}

export function totalGrams(entries: readonly RollupEntry[]): number {
  return effectiveEntries(entries).reduce((sum, entry) => sum + entry.grams, 0);
}

function groupTotals(
  entries: readonly RollupEntry[],
  keyOf: (entry: RollupEntry) => string,
): Map<string, CategoryTotals> {
  const groups = new Map<string, RollupEntry[]>();
  // Correct first: a correction and its original may fall in different groups.
  for (const entry of effectiveEntries(entries)) {
    const key = keyOf(entry);
    const group = groups.get(key);
    if (group) group.push(entry);
    else groups.set(key, [entry]);
  }
  return new Map(
    [...groups].sort(([a], [b]) => a.localeCompare(b)).map(([key, group]) => [key, totalsByCategory(group)]),
  );
}

/** Keyed by "YYYY-MM-DD". */
export function dailyTotals(entries: readonly RollupEntry[]) {
  return groupTotals(entries, (entry) => istDate(entry.at));
}

/** Keyed by "YYYY-MM". */
export function monthlyTotals(entries: readonly RollupEntry[]) {
  return groupTotals(entries, (entry) => istDate(entry.at).slice(0, 7));
}

export function yearlyTotals(entries: readonly RollupEntry[], year: number): CategoryTotals {
  return totalsByCategory(
    effectiveEntries(entries).filter((entry) => istDate(entry.at).startsWith(`${year}-`)),
  );
}

export function kgPerBedPerDay(grams: number, beds: number, days: number): number | null {
  if (beds <= 0 || days <= 0) return null;
  return grams / 1000 / beds / days;
}

/** For totals on screen: kilograms to one decimal. The only place weights are rounded. */
export function formatKg(grams: number): string {
  return (Math.round(grams / 100) / 10).toFixed(1);
}

/** Exact kilograms, for single entries and for editing. */
export function exactKg(grams: number): string {
  return String(grams / 1000);
}

/** Reads typed kilograms as whole grams without floating point; null if not a weight. */
export function kgToGrams(text: string): number | null {
  const match = /^(\d*)(?:\.(\d{0,3}))?$/.exec(text.trim());
  if (!match) return null;
  const [, whole = "", fraction = ""] = match;
  if (!whole && !fraction) return null;
  return Number(whole) * 1000 + Number(fraction.padEnd(3, "0"));
}

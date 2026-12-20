// Pure sums behind the dashboard, the annual report and the CSV files.
// Whole grams throughout; dates are Asia/Kolkata "YYYY-MM-DD" strings.
import type { CategoryCode, CategoryTotals } from "./totals";
import { istDate } from "./totals";

export const BIOMEDICAL: readonly CategoryCode[] = ["YELLOW", "RED", "WHITE", "BLUE"];

export function biomedicalGrams(totals: CategoryTotals): number {
  return BIOMEDICAL.reduce((sum, code) => sum + totals[code].grams, 0);
}

/**
 * The part of a year the register covers: from its first entry (or 1 January)
 * up to today (or 31 December). Averages are taken over this, so a hospital that
 * started in October is not divided by twelve.
 */
export function coverage(year: number, firstEntry: string | null, today: string) {
  const none = { from: null, to: null, days: 0, months: 0 };
  if (!firstEntry) return none;
  const from = firstEntry > `${year}-01-01` ? firstEntry : `${year}-01-01`;
  const to = today < `${year}-12-31` ? today : `${year}-12-31`;
  if (from > to) return none;
  const days = Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1;
  const months = Number(to.slice(5, 7)) - Number(from.slice(5, 7)) + 1;
  return { from, to, days, months };
}

/** Red waste as a share of each ward's bio-medical waste, highest first. */
export function redShare(rows: ReadonlyArray<{ ward: string; category: CategoryCode; grams: number }>) {
  const wards = new Map<string, { red: number; total: number }>();
  for (const row of rows) {
    if (!BIOMEDICAL.includes(row.category)) continue;
    const ward = wards.get(row.ward) ?? { red: 0, total: 0 };
    ward.total += row.grams;
    if (row.category === "RED") ward.red += row.grams;
    wards.set(row.ward, ward);
  }
  return [...wards]
    .filter(([, { total }]) => total > 0)
    .map(([ward, { red, total }]) => ({ ward, red, total, share: red / total }))
    .sort((a, b) => b.share - a.share);
}

type IncidentRow = { kind: string; staffRef: string | null; actionTaken: string };

/** Form IV section 8. Waste put in the wrong bin is not counted as an accident. */
export function accidents(incidents: readonly IncidentRow[]) {
  const rows = incidents.filter((incident) => incident.kind !== "MIXING_ERROR");
  const injured = rows.filter((row) => row.kind === "NEEDLE_STICK" || row.kind === "SHARPS_INJURY");
  // One person per staff ID; an injury without an ID counts as a person of its own.
  const persons =
    new Set(injured.map((row) => row.staffRef).filter(Boolean)).size +
    injured.filter((row) => !row.staffRef).length;
  return { count: rows.length, persons, actions: [...new Set(rows.map((row) => row.actionTaken))] };
}

/** A cell that a spreadsheet cannot mistake for a formula. */
export function csvCell(value: string | number | null | undefined): string {
  let text = value == null ? "" : String(value);
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/** With a byte-order mark, so Excel reads Hindi correctly. */
export function toCsv(rows: ReadonlyArray<ReadonlyArray<string | number | null | undefined>>): string {
  return "﻿" + rows.map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

export interface CsvEntry {
  id: string;
  at: Date;
  ward: string;
  category: CategoryCode;
  grams: number;
  bags: number;
  enteredBy: string;
  correctsEntryId: string | null;
  correctionReason: string | null;
}

/**
 * Every entry, corrected ones included. Adding up `counted_grams` gives the same
 * totals as the screens, to the gram.
 */
export function wasteCsv(entries: readonly CsvEntry[]): string {
  const replaced = new Set(entries.map((entry) => entry.correctsEntryId));
  const clock = (at: Date) => new Date(at.getTime() + 330 * 60_000).toISOString().slice(11, 16);
  return toCsv([
    ["date", "time", "ward", "category", "bags", "grams", "counted_grams", "status",
      "entered_by", "correction_reason", "entry_id", "corrects_entry_id"],
    ...entries.map((entry) => [
      istDate(entry.at),
      clock(entry.at),
      entry.ward,
      entry.category,
      entry.bags,
      entry.grams,
      replaced.has(entry.id) ? 0 : entry.grams,
      replaced.has(entry.id) ? "corrected" : "counted",
      entry.enteredBy,
      entry.correctionReason,
      entry.id,
      entry.correctsEntryId,
    ]),
  ]);
}

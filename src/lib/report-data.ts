// Reads for the dashboard, the annual report and the CSV files.
import { db } from "@/lib/db";
import { formRows, INPUT_GROUPS, type FormData4 } from "@/lib/form-iv";
import { accidents, BIOMEDICAL, biomedicalGrams, coverage, redShare, type CsvEntry } from "@/lib/reports";
import {
  dailyTotals,
  istDate,
  istDayRange,
  kgPerBedPerDay,
  monthlyTotals,
  totalsByCategory,
  yearlyTotals,
  type CategoryTotals,
  type RollupEntry,
} from "@/lib/totals";

const DAY_MS = 86_400_000;
export const TREND_DAYS = 30;

const rangeOf = (from: string, to: string) => ({ gte: istDayRange(from).from, lt: istDayRange(to).to });
const standing = { cancelled: false, correctedBy: { is: null } } as const;

/** Entries between two dates. Codes and names are looked up here, not joined per row. */
export async function loadEntries(from: string, to: string) {
  const categories = await db.category.findMany();
  const codes = new Map(categories.map((category) => [category.id, category.code]));
  const rows = await db.wasteEntry.findMany({
    where: { at: rangeOf(from, to) },
    orderBy: [{ at: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      wardId: true,
      categoryId: true,
      enteredById: true,
      grams: true,
      bags: true,
      at: true,
      correctsEntryId: true,
      correctionReason: true,
    },
  });
  return rows.map((row) => ({ ...row, category: codes.get(row.categoryId)! }));
}

export async function csvEntries(from: string, to: string): Promise<CsvEntry[]> {
  const [rows, wards, users] = await Promise.all([
    loadEntries(from, to),
    db.ward.findMany({ select: { id: true, name: true } }),
    db.user.findMany({ select: { id: true, name: true } }),
  ]);
  const wardNames = new Map(wards.map((ward) => [ward.id, ward.name]));
  const userNames = new Map(users.map((user) => [user.id, user.name]));
  return rows.map((row) => ({
    ...row,
    ward: wardNames.get(row.wardId) ?? "",
    enteredBy: userNames.get(row.enteredById) ?? "",
  }));
}

async function firstEntryDate(): Promise<string | null> {
  const { _min } = await db.wasteEntry.aggregate({ _min: { at: true } });
  return _min.at ? istDate(_min.at) : null;
}

/** Years that have records, newest first, always including this one. */
export async function reportYears(now = new Date()): Promise<number[]> {
  const first = await firstEntryDate();
  const current = Number(istDate(now).slice(0, 4));
  const start = first ? Number(first.slice(0, 4)) : current;
  return Array.from({ length: current - start + 1 }, (_, index) => current - index);
}

export async function monthlyReport(year: number, now = new Date()) {
  const [entries, first, hospital] = await Promise.all([
    loadEntries(`${year}-01-01`, `${year}-12-31`),
    firstEntryDate(),
    db.hospital.findFirst(),
  ]);
  const covered = coverage(year, first, istDate(now));
  const totals = yearlyTotals(entries, year);
  return {
    year,
    ...covered,
    beds: hospital?.beds ?? 0,
    totals,
    biomedicalKgPerBedPerDay: kgPerBedPerDay(biomedicalGrams(totals), hospital?.beds ?? 0, covered.days),
    byMonth: [...monthlyTotals(entries)].map(([month, value]) => ({ month, totals: value })),
  };
}

export async function recentTrend(now = new Date()) {
  const today = istDate(now);
  const days = Array.from({ length: TREND_DAYS }, (_, index) =>
    istDate(new Date(now.getTime() - (TREND_DAYS - 1 - index) * DAY_MS)),
  );
  const [entries, wards] = await Promise.all([
    loadEntries(days[0]!, today),
    db.ward.findMany({ select: { id: true, name: true } }),
  ]);
  const wardNames = new Map(wards.map((ward) => [ward.id, ward.name]));
  const byDay = dailyTotals(entries);
  const effective: RollupEntry[] = entries;
  const empty = totalsByCategory([]);
  const replaced = new Set(effective.map((entry) => entry.correctsEntryId));
  return {
    byDay: days.map((date) => ({ date, totals: byDay.get(date) ?? empty })),
    redShare: redShare(
      entries
        .filter((entry) => !replaced.has(entry.id) && BIOMEDICAL.includes(entry.category))
        .map((entry) => ({ ward: wardNames.get(entry.wardId) ?? "", category: entry.category, grams: entry.grams })),
    ),
  };
}

/** What was typed for a year, or the lasting facts from the year before. */
export async function savedDetails(year: number) {
  const rows = await db.annualReportData.findMany({ where: { year: { in: [year, year - 1] } } });
  const flatten = (row: (typeof rows)[number]) =>
    ({
      ...(row.treatmentJson as object),
      ...(row.recyclablesJson as object),
      ...(row.otherJson as object),
    }) as Record<string, string | null>;
  const own = rows.find((row) => row.year === year);
  const values: Record<string, string> = {};
  const source = own ?? rows.find((row) => row.year === year - 1);
  if (source) {
    const all = flatten(source);
    const keys: string[] = INPUT_GROUPS.filter((group) => own || group.carry).flatMap((group) =>
      group.fields.map(([key]) => key),
    );
    for (const key of keys) if (all[key]) values[key] = all[key];
  }
  return {
    values,
    copiedFrom: !own && source ? source.year : null,
    certifiedBy: own?.certifiedBy ?? null,
    certifiedOn: own?.certifiedOn?.toISOString().slice(0, 10) ?? null,
    certifiedPlace: own ? (flatten(own).certifiedPlace ?? null) : null,
  };
}

export async function annualReport(year: number, now = new Date()) {
  const period = rangeOf(`${year}-01-01`, `${year}-12-31`);
  const calendar = { gte: new Date(`${year}-01-01T00:00:00Z`), lte: new Date(`${year}-12-31T00:00:00Z`) };
  const [monthly, hospital, pickups, trainings, incidents, saved] = await Promise.all([
    monthlyReport(year, now),
    db.hospital.findFirst(),
    db.pickup.findMany({ where: { dateTime: period, ...standing }, select: { vehicleNo: true } }),
    db.training.findMany({ where: { date: calendar, ...standing }, select: { attendeesCount: true } }),
    db.incident.findMany({
      where: { at: period, ...standing },
      select: { kind: true, staffRef: true, actionTaken: true },
      orderBy: { at: "asc" },
    }),
    savedDetails(year),
  ]);
  const data: FormData4 = {
    year,
    hospital: {
      name: hospital?.name ?? "",
      address: hospital?.address ?? "",
      beds: hospital?.beds ?? 0,
      authorisationNo: hospital?.authorisationNo ?? null,
      authValidTo: hospital?.authValidTo?.toISOString().slice(0, 10) ?? null,
      cbwtfName: hospital?.cbwtfName ?? null,
    },
    totals: monthly.totals,
    months: monthly.months,
    vehicles: new Set(pickups.map((pickup) => pickup.vehicleNo)).size,
    trainings: {
      count: trainings.length,
      people: trainings.reduce((sum, training) => sum + training.attendeesCount, 0),
    },
    accidents: accidents(incidents),
    entered: saved.values,
  };
  return { year, rows: formRows(data), totals: monthly.totals as CategoryTotals, saved, data };
}

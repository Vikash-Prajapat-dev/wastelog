import { describe, expect, it } from "vitest";

import { buildDemoActivity } from "../../prisma/demo-data";
import { formRows, INPUT_KEYS, type FormData4 } from "./form-iv";
import { accidents, coverage, csvCell, redShare, wasteCsv, type CsvEntry } from "./reports";
import { CATEGORY_CODES, istDate, yearlyTotals } from "./totals";

const demo = buildDemoActivity(new Date("2026-12-18T12:00:00Z"));
const entries: CsvEntry[] = demo.entries.map((entry, index) => ({
  id: String(index),
  at: entry.at,
  ward: `Ward ${entry.wardIndex}`,
  category: entry.category,
  grams: entry.grams,
  bags: entry.bags,
  enteredBy: "Demo",
  correctsEntryId: entry.corrects === undefined ? null : String(entry.corrects),
  correctionReason: entry.reason ?? null,
}));

describe("CSV against the annual totals", () => {
  it("adds up to the same figure for every category, to the gram", () => {
    const year = entries.filter((entry) => istDate(entry.at).startsWith("2026-"));
    const [header = "", ...lines] = wasteCsv(year).replace("﻿", "").trim().split("\r\n");
    const columns = header.split(",");
    const sums = Object.fromEntries(CATEGORY_CODES.map((code) => [code, 0]));
    for (const line of lines) {
      const cells = line.split(",");
      sums[cells[columns.indexOf("category")]!]! += Number(cells[columns.indexOf("counted_grams")]);
    }
    const totals = yearlyTotals(year, 2026);
    for (const code of CATEGORY_CODES) expect(sums[code]).toBe(totals[code].grams);
    expect(year.some((entry) => entry.correctsEntryId)).toBe(true);
  });
});

describe("csvCell", () => {
  it("quotes commas and defuses formulas", () => {
    expect(csvCell('a,"b"')).toBe('"a,""b"""');
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell(-5)).toBe("-5");
    expect(csvCell(null)).toBe("");
  });
});

describe("coverage", () => {
  it("is the whole year once the register is older than it", () => {
    expect(coverage(2026, "2025-03-01", "2027-02-01")).toEqual({
      from: "2026-01-01", to: "2026-12-31", days: 365, months: 12,
    });
  });
  it("starts at the first entry and stops at today", () => {
    expect(coverage(2026, "2026-10-15", "2026-12-01")).toMatchObject({ days: 48, months: 3 });
  });
  it("is empty before the register began", () => {
    expect(coverage(2024, "2026-10-15", "2026-12-01").days).toBe(0);
    expect(coverage(2026, null, "2026-12-01").months).toBe(0);
  });
});

describe("redShare and accidents", () => {
  it("ranks wards by red share of bio-medical waste, ignoring general", () => {
    const rows = redShare([
      { ward: "A", category: "RED", grams: 100 },
      { ward: "A", category: "YELLOW", grams: 300 },
      { ward: "A", category: "GENERAL", grams: 9000 },
      { ward: "B", category: "RED", grams: 100 },
      { ward: "C", category: "GENERAL", grams: 100 },
    ]);
    expect(rows.map((row) => [row.ward, row.share])).toEqual([["B", 1], ["A", 0.25]]);
  });

  it("counts people once and leaves out wrong-bin mistakes", () => {
    const row = (kind: string, staffRef: string | null) => ({ kind, staffRef, actionTaken: kind });
    expect(
      accidents([
        row("NEEDLE_STICK", "E1"),
        row("SHARPS_INJURY", "E1"),
        row("NEEDLE_STICK", null),
        row("SPILL", null),
        row("MIXING_ERROR", "E2"),
      ]),
    ).toMatchObject({ count: 4, persons: 2 });
  });
});

describe("formRows", () => {
  const data: FormData4 = {
    year: 2026,
    hospital: { name: "H", address: "Road", beds: 50, authorisationNo: "A1", authValidTo: null, cbwtfName: "C" },
    totals: yearlyTotals(entries, 2026),
    months: 12,
    vehicles: 2,
    trainings: { count: 4, people: 95 },
    accidents: { count: 3, persons: 2, actions: ["Washed"] },
    entered: { eq2Units: "1", personsAffected: "3" },
  };
  const value = (label: string) => formRows(data).find((row) => row.label === label)?.values;

  it("covers sections 1 to 12 and fills what the register knows", () => {
    const numbers = formRows(data).map((row) => row.no).filter((no) => /^\d+$/.test(no));
    expect(numbers).toEqual(["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"]);
    expect(value("Number of personnel trained")).toEqual(["95"]);
    expect(value("Autoclaves")).toEqual(["1", "", ""]);
  });

  it("lets a typed figure override a counted one", () => {
    expect(value("Number of persons affected")).toEqual(["3"]);
    expect(value("No. of vehicles used for collection and transportation of bio-medical waste")).toEqual(["2"]);
  });

  it("has no repeated input key", () => {
    expect(new Set(INPUT_KEYS).size).toBe(INPUT_KEYS.length);
  });
});

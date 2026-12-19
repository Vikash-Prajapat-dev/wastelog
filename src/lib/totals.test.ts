import { describe, expect, it } from "vitest";

import {
  dailyTotals,
  effectiveEntries,
  formatKg,
  istDate,
  istDayRange,
  kgPerBedPerDay,
  kgToGrams,
  monthlyTotals,
  shiftOf,
  shiftRange,
  totalGrams,
  totalsByCategory,
  yearlyTotals,
  type RollupEntry,
} from "./totals";

let counter = 0;
function entry(at: string, grams: number, extra: Partial<RollupEntry> = {}): RollupEntry {
  counter += 1;
  return { id: `e${counter}`, category: "YELLOW", grams, bags: 1, at: new Date(at), correctsEntryId: null, ...extra };
}

describe("dates in India", () => {
  it("changes the date at midnight IST, not UTC", () => {
    expect(istDate(new Date("2026-12-31T18:29:59Z"))).toBe("2026-12-31");
    expect(istDate(new Date("2026-12-31T18:30:00Z"))).toBe("2027-01-01");
  });

  it("gives the UTC bounds of an IST day", () => {
    expect(istDayRange("2027-01-01")).toEqual({
      from: new Date("2026-12-31T18:30:00Z"),
      to: new Date("2027-01-01T18:30:00Z"),
    });
  });
});

describe("shifts", () => {
  it.each([
    ["2026-03-10T00:30:00Z", "MORNING", "2026-03-10"], // 06:00 IST
    ["2026-03-10T08:29:00Z", "MORNING", "2026-03-10"], // 13:59 IST
    ["2026-03-10T08:30:00Z", "EVENING", "2026-03-10"], // 14:00 IST
    ["2026-03-10T16:30:00Z", "NIGHT", "2026-03-10"], // 22:00 IST
    ["2026-03-11T00:29:00Z", "NIGHT", "2026-03-10"], // 05:59 IST next day
  ])("puts %s in the %s shift of %s", (at, shift, date) => {
    expect(shiftOf(new Date(at))).toEqual({ shift, date });
  });

  it("runs the night shift across midnight", () => {
    expect(shiftRange("2026-03-10", "NIGHT")).toEqual({
      from: new Date("2026-03-10T16:30:00Z"),
      to: new Date("2026-03-11T00:30:00Z"),
    });
  });
});

describe("corrections", () => {
  it("replaces a corrected entry with its correction", () => {
    const original = entry("2026-03-10T04:00:00Z", 5000);
    const fix = entry("2026-03-10T04:00:00Z", 500, { correctsEntryId: original.id });

    expect(effectiveEntries([original, fix])).toEqual([fix]);
    expect(totalGrams([original, fix])).toBe(500);
  });

  it("counts only the last link of a chain", () => {
    const first = entry("2026-03-10T04:00:00Z", 5000);
    const second = entry("2026-03-10T04:00:00Z", 4000, { correctsEntryId: first.id });
    const third = entry("2026-03-10T04:00:00Z", 0, { bags: 0, correctsEntryId: second.id });

    expect(totalGrams([third, first, second])).toBe(0);
  });

  it("moves the weight when the category was wrong", () => {
    const original = entry("2026-03-10T04:00:00Z", 900);
    const fix = entry("2026-03-10T04:00:00Z", 900, { category: "RED", correctsEntryId: original.id });
    const totals = totalsByCategory([original, fix]);

    expect(totals.YELLOW).toEqual({ grams: 0, bags: 0 });
    expect(totals.RED).toEqual({ grams: 900, bags: 1 });
  });
});

describe("gram totals", () => {
  it("adds whole grams with no rounding drift", () => {
    const many = Array.from({ length: 1000 }, () => entry("2026-03-10T04:00:00Z", 1));

    expect(totalGrams(many)).toBe(1000);
  });

  it("lists every category, including those with nothing", () => {
    const totals = totalsByCategory([entry("2026-03-10T04:00:00Z", 1200, { bags: 2 })]);

    expect(Object.keys(totals)).toEqual(["YELLOW", "RED", "WHITE", "BLUE", "GENERAL"]);
    expect(totals.YELLOW).toEqual({ grams: 1200, bags: 2 });
    expect(totals.BLUE).toEqual({ grams: 0, bags: 0 });
  });
});

describe("roll-ups", () => {
  const entries = [
    entry("2026-03-10T04:00:00Z", 100),
    entry("2026-03-10T18:00:00Z", 200), // 23:30 IST on the 10th
    entry("2026-03-10T19:00:00Z", 400), // 00:30 IST on the 11th
    entry("2026-04-01T04:00:00Z", 800, { category: "RED" }),
  ];

  it("groups by IST day", () => {
    const days = dailyTotals(entries);

    expect([...days.keys()]).toEqual(["2026-03-10", "2026-03-11", "2026-04-01"]);
    expect(days.get("2026-03-10")?.YELLOW.grams).toBe(300);
    expect(days.get("2026-03-11")?.YELLOW.grams).toBe(400);
  });

  it("groups by IST month", () => {
    const months = monthlyTotals(entries);

    expect([...months.keys()]).toEqual(["2026-03", "2026-04"]);
    expect(months.get("2026-03")?.YELLOW.grams).toBe(700);
    expect(months.get("2026-04")?.RED.grams).toBe(800);
  });

  it("splits years at midnight IST on 31 December", () => {
    const boundary = [entry("2026-12-31T18:29:59Z", 10), entry("2026-12-31T18:30:00Z", 20)];

    expect(yearlyTotals(boundary, 2026).YELLOW.grams).toBe(10);
    expect(yearlyTotals(boundary, 2027).YELLOW.grams).toBe(20);
  });

  it("keeps daily and monthly sums equal to the overall total", () => {
    const sum = (groups: Map<string, ReturnType<typeof totalsByCategory>>) =>
      [...groups.values()].reduce((all, group) => all + Object.values(group).reduce((n, c) => n + c.grams, 0), 0);

    expect(sum(dailyTotals(entries))).toBe(totalGrams(entries));
    expect(sum(monthlyTotals(entries))).toBe(totalGrams(entries));
  });
});

describe("weights on screen", () => {
  it.each([
    [0, "0.0"],
    [49, "0.0"],
    [50, "0.1"],
    [1250, "1.3"],
    [1234567, "1234.6"],
  ])("shows %i g as %s kg", (grams, shown) => {
    expect(formatKg(grams)).toBe(shown);
  });

  it.each([
    ["1", 1000],
    ["1.5", 1500],
    ["0.001", 1],
    [".25", 250],
    ["2.", 2000],
    ["1.005", 1005], // floating point would give 1004
  ])("reads %s kg as %i g", (text, grams) => {
    expect(kgToGrams(text)).toBe(grams);
  });

  it.each(["", ".", "-1", "1.2345", "1,5", "abc", "1e3"])("refuses %j", (text) => {
    expect(kgToGrams(text)).toBeNull();
  });
});

describe("kg per bed per day", () => {
  it("divides kilograms by beds and days", () => {
    expect(kgPerBedPerDay(1_080_000, 120, 30)).toBeCloseTo(0.3);
  });

  it("gives nothing when there are no beds or days", () => {
    expect(kgPerBedPerDay(1000, 0, 30)).toBeNull();
    expect(kgPerBedPerDay(1000, 10, 0)).toBeNull();
  });
});

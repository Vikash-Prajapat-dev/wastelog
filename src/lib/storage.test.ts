import { describe, expect, it } from "vitest";

import { TOLERANCE_GRAMS, latestSnapshots, storageFlag } from "./storage";

// Day end of 10 March is midnight IST, 2026-03-10T18:30Z. 48 hours before is 8 March 18:30Z.
const at = (iso: string, grams: number) => ({ at: new Date(iso), grams });

describe("storageFlag", () => {
  const generated = [
    at("2026-03-08T04:00:00Z", 3000), // older than 48 hours at day end
    at("2026-03-09T04:00:00Z", 2000),
    at("2026-03-10T04:00:00Z", 1000),
  ];

  it("is clear when everything stored was generated within the limit", () => {
    expect(storageFlag("2026-03-10", 3000, generated, 48)).toEqual({ overdue: false, overdueGrams: 0 });
  });

  it("flags the part that must be older than the limit", () => {
    expect(storageFlag("2026-03-10", 5000, generated, 48)).toEqual({ overdue: true, overdueGrams: 2000 });
  });

  it("allows for small differences between scales", () => {
    expect(storageFlag("2026-03-10", 3000 + TOLERANCE_GRAMS, generated, 48).overdue).toBe(false);
    expect(storageFlag("2026-03-10", 3001 + TOLERANCE_GRAMS, generated, 48).overdue).toBe(true);
  });

  it("uses the hospital's own limit", () => {
    expect(storageFlag("2026-03-10", 3000, generated, 24).overdue).toBe(true);
    expect(storageFlag("2026-03-10", 6000, generated, 72).overdue).toBe(false);
  });

  it("ignores waste logged after the day ended", () => {
    const later = [...generated, at("2026-03-11T04:00:00Z", 9000)];

    expect(storageFlag("2026-03-10", 5000, later, 48).overdue).toBe(true);
  });
});

describe("latestSnapshots", () => {
  it("keeps the newest record for each date and category", () => {
    const row = (date: string, categoryId: string, grams: number, created: number) => ({
      date: new Date(date),
      categoryId,
      gramsStored: grams,
      createdAt: new Date(created),
    });
    const rows = [
      row("2026-03-10", "y", 100, 1),
      row("2026-03-10", "y", 200, 2),
      row("2026-03-10", "r", 300, 1),
    ];

    expect(latestSnapshots(rows).map((r) => r.gramsStored).sort()).toEqual([200, 300]);
  });
});

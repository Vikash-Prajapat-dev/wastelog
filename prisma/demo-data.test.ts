import { describe, expect, it } from "vitest";

import { DEMO_WARDS, buildDemoActivity, startOfIstDay } from "./demo-data";

const now = new Date("2026-12-18T12:00:00Z");

describe("startOfIstDay", () => {
  it("rolls over at 18:30 UTC, which is midnight in India", () => {
    expect(startOfIstDay(new Date("2026-12-31T18:29:59Z"))).toBe(Date.parse("2026-12-30T18:30:00Z"));
    expect(startOfIstDay(new Date("2026-12-31T18:30:00Z"))).toBe(Date.parse("2026-12-31T18:30:00Z"));
  });
});

describe("buildDemoActivity", () => {
  const { entries, pickups } = buildDemoActivity(now);

  it("covers 8 waste points and 24 pick-ups", () => {
    expect(DEMO_WARDS).toHaveLength(8);
    expect(new Set(entries.map((entry) => entry.wardIndex)).size).toBe(8);
    expect(pickups).toHaveLength(24);
  });

  it("stores weights as positive whole grams with nothing in the future", () => {
    for (const entry of entries) {
      expect(Number.isInteger(entry.grams) && entry.grams > 0).toBe(true);
      expect(entry.at.getTime()).toBeLessThanOrEqual(now.getTime());
    }
    for (const pickup of pickups) {
      expect(pickup.at.getTime()).toBeLessThanOrEqual(now.getTime());
    }
  });

  it("points each correction at an earlier entry for the same ward and category", () => {
    const corrections = entries.flatMap((entry, index) =>
      entry.corrects === undefined ? [] : [{ entry, index, target: entry.corrects }],
    );

    expect(corrections.length).toBeGreaterThan(0);
    for (const { entry, index, target } of corrections) {
      expect(target).toBeLessThan(index);
      expect(entries[target]).toMatchObject({
        wardIndex: entry.wardIndex,
        category: entry.category,
      });
      expect(entry.reason).toBeTruthy();
    }
  });

  it("gives the same figures on every run", () => {
    expect(buildDemoActivity(now)).toEqual({ entries, pickups });
  });
});

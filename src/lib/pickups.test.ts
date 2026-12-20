import { describe, expect, it } from "vitest";

import { buildDemoActivity } from "../../prisma/demo-data";
import { reconcile, vehicleLog, type ManifestInput } from "./pickups";
import type { CategoryCode, RollupEntry } from "./totals";

const at = (text: string) => new Date(`${text}:00+05:30`);

let next = 0;
const entry = (category: CategoryCode, grams: number, when: string, correctsEntryId: string | null = null) => ({
  id: `e${++next}`,
  category,
  grams,
  bags: 1,
  at: at(when),
  correctsEntryId,
});

const pickup = (id: string, when: string, lines: ManifestInput["lines"]): ManifestInput => ({
  id,
  at: at(when),
  lines,
});

describe("reconcile", () => {
  const entries: RollupEntry[] = [
    entry("YELLOW", 1000, "2026-03-01T09:00"),
    entry("RED", 500, "2026-03-01T09:00"),
    entry("YELLOW", 2000, "2026-03-02T09:00"),
    entry("YELLOW", 300, "2026-03-02T12:00"), // at the moment of the second pick-up
    entry("YELLOW", 400, "2026-03-02T15:00"),
  ];

  it("compares each pick-up with what was logged since the one before", () => {
    const result = reconcile(
      [
        pickup("b", "2026-03-02T12:00", [{ category: "YELLOW", grams: 2200 }]),
        pickup("a", "2026-03-01T12:00", [{ category: "YELLOW", grams: 1000 }]),
      ],
      entries,
    );
    expect(result.get("a")?.YELLOW).toEqual({ collected: 1000, logged: 1000 });
    expect(result.get("b")?.YELLOW).toEqual({ collected: 2200, logged: 2300 });
  });

  it("takes in waste logged seconds into the minute on the manifest", () => {
    const late = { ...entry("RED", 100, "2026-03-01T12:00"), at: new Date("2026-03-01T12:00:45+05:30") };
    const result = reconcile(
      [
        pickup("a", "2026-03-01T12:00", [{ category: "RED", grams: 100 }]),
        pickup("b", "2026-03-02T12:00", [{ category: "RED", grams: 0 }]),
      ],
      [late],
    );
    expect(result.get("a")?.RED.logged).toBe(100);
    expect(result.get("b")?.RED.logged).toBe(0);
  });

  it("keeps counting a category until it is actually collected", () => {
    const result = reconcile(
      [
        pickup("a", "2026-03-01T12:00", [{ category: "YELLOW", grams: 1000 }]),
        pickup("b", "2026-03-02T18:00", [{ category: "RED", grams: 500 }]),
      ],
      entries,
    );
    expect(result.get("a")?.RED).toEqual({ collected: null, logged: 500 });
    expect(result.get("b")?.RED).toEqual({ collected: 500, logged: 500 });
    expect(result.get("b")?.YELLOW).toEqual({ collected: null, logged: 2700 });
  });

  it("treats a weighed zero as collected", () => {
    const result = reconcile(
      [
        pickup("a", "2026-03-01T12:00", [{ category: "YELLOW", grams: 0 }]),
        pickup("b", "2026-03-02T18:00", [{ category: "YELLOW", grams: 2700 }]),
      ],
      entries,
    );
    expect(result.get("b")?.YELLOW.logged).toBe(2700);
  });

  it("uses the corrected weight", () => {
    const first = entry("BLUE", 900, "2026-03-01T09:00");
    const result = reconcile(
      [pickup("a", "2026-03-01T12:00", [{ category: "BLUE", grams: 800 }])],
      [first, entry("BLUE", 800, "2026-03-01T09:00", first.id)],
    );
    expect(result.get("a")?.BLUE).toEqual({ collected: 800, logged: 800 });
  });

  it("stays within 2% on the demo year", () => {
    const demo = buildDemoActivity(at("2026-12-18T18:00"));
    const rows: RollupEntry[] = demo.entries.map((item, index) => ({
      id: String(index),
      category: item.category,
      grams: item.grams,
      bags: item.bags,
      at: item.at,
      correctsEntryId: item.corrects === undefined ? null : String(item.corrects),
    }));
    const manifests = demo.pickups.map((item, index) => ({ id: String(index), ...item }));
    const result = reconcile(manifests, rows);
    for (const manifest of manifests) {
      for (const line of manifest.lines) {
        const { logged } = result.get(manifest.id)![line.category as "YELLOW"];
        expect(Math.abs(line.grams - logged)).toBeLessThanOrEqual(logged * 0.02 + 1);
      }
    }
  });
});

describe("vehicleLog", () => {
  it("groups trips by vehicle, newest first", () => {
    const trip = (vehicleNo: string, when: string, driverName: string, grams: number) => ({
      vehicleNo,
      driverName,
      collectorName: "C",
      at: at(when),
      lines: [{ category: "RED" as const, grams }],
    });
    const log = vehicleLog([
      trip("AA 1", "2026-03-01T12:00", "Ravi", 100),
      trip("BB 2", "2026-03-02T12:00", "Sunil", 50),
      trip("AA 1", "2026-03-03T12:00", "Meena", 200),
    ]);
    expect(log).toEqual([
      {
        vehicleNo: "AA 1",
        trips: 2,
        grams: 300,
        lastAt: at("2026-03-03T12:00"),
        drivers: ["Meena", "Ravi"],
        collectors: ["C"],
      },
      expect.objectContaining({ vehicleNo: "BB 2", trips: 1 }),
    ]);
  });
});

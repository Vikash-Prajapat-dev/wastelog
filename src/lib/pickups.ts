// Pure sums over pick-up manifests. Whole grams throughout.
import { STORED_CATEGORIES } from "./storage";
import { effectiveEntries, type CategoryCode, type RollupEntry } from "./totals";

export type CollectedCategory = (typeof STORED_CATEGORIES)[number];

export interface ManifestInput {
  id: string;
  at: Date;
  lines: ReadonlyArray<{ category: CategoryCode; grams: number }>;
}

export type Reconciliation = Record<CollectedCategory, { collected: number | null; logged: number }>;

/**
 * For each pick-up, what was logged per category since that category was last
 * collected. `collected` is null when the manifest has no weight for it.
 * Pass only manifests that still stand (not corrected or cancelled).
 */
export function reconcile(
  pickups: readonly ManifestInput[],
  entries: readonly RollupEntry[],
): Map<string, Reconciliation> {
  const effective = effectiveEntries(entries);
  // Where the last collection of each category ended.
  const lastTaken = new Map<CategoryCode, number>();

  return new Map(
    [...pickups]
      .sort((a, b) => a.at.getTime() - b.at.getTime())
      .map((pickup) => {
        // A manifest time is typed to the minute, so it takes in that whole minute.
        const cutoff = pickup.at.getTime() + 60_000;
        const rows = STORED_CATEGORIES.map((code) => {
          const since = lastTaken.get(code) ?? -Infinity;
          const logged = effective.reduce(
            (sum, entry) =>
              entry.category === code && entry.at.getTime() >= since && entry.at.getTime() < cutoff
                ? sum + entry.grams
                : sum,
            0,
          );
          const line = pickup.lines.find((item) => item.category === code);
          if (line) lastTaken.set(code, cutoff);
          return [code, { collected: line ? line.grams : null, logged }] as const;
        });
        return [pickup.id, Object.fromEntries(rows) as Reconciliation];
      }),
  );
}

export interface Trip {
  vehicleNo: string;
  driverName: string;
  collectorName: string;
  at: Date;
  lines: ReadonlyArray<{ grams: number }>;
}

/** One row per vehicle: how often it came, what it took and who came with it. */
export function vehicleLog(trips: readonly Trip[]) {
  const vehicles = new Map<string, Trip[]>();
  for (const trip of [...trips].sort((a, b) => b.at.getTime() - a.at.getTime())) {
    vehicles.set(trip.vehicleNo, [...(vehicles.get(trip.vehicleNo) ?? []), trip]);
  }
  return [...vehicles].map(([vehicleNo, visits]) => ({
    vehicleNo,
    trips: visits.length,
    grams: visits.flatMap((visit) => visit.lines).reduce((sum, line) => sum + line.grams, 0),
    lastAt: visits[0]!.at,
    drivers: [...new Set(visits.map((visit) => visit.driverName))],
    collectors: [...new Set(visits.map((visit) => visit.collectorName))],
  }));
}

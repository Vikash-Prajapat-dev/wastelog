// Manifests, incidents and trainings are never edited. A correction is a new
// record that points at the one it replaces, and may cancel it outright.
import { ApiError } from "@/lib/api";

export interface Correctable {
  cancelled: boolean;
  correctedBy: { id: string } | null;
}

export type RecordStatus = "current" | "replaced" | "cancelled";

export function recordStatus(record: Correctable): RecordStatus {
  if (record.correctedBy) return "replaced";
  return record.cancelled ? "cancelled" : "current";
}

/** The records that count towards totals. */
export function current<T extends Correctable>(records: readonly T[]): T[] {
  return records.filter((record) => recordStatus(record) === "current");
}

/** Only the BMW officer corrects, and each record can be corrected once. */
export function assertCorrectable(role: string, target: { correctedBy: { id: string } | null } | null) {
  if (role !== "OFFICER") throw new ApiError(403, "FORBIDDEN", "Only the BMW officer corrects records");
  if (!target) throw new ApiError(404, "NOT_FOUND", "Record not found");
  if (target.correctedBy) {
    throw new ApiError(409, "ALREADY_CORRECTED", "This record has already been corrected");
  }
}

/** Allows a few minutes for a phone clock that runs ahead. */
export function assertNotFuture(at: Date, now = new Date()) {
  if (at.getTime() > now.getTime() + 5 * 60_000) {
    throw new ApiError(400, "IN_FUTURE", "That date or time is in the future");
  }
}

// Writes a note in the audit log for each storage record that is past the limit,
// so it is on file even if nobody opened the storage screen that day.
import { db } from "@/lib/db";
import { storageLog } from "@/lib/storage-log";

const HOUR_MS = 3_600_000;

export async function flagOverdueStorage(now = new Date()): Promise<number> {
  const { rows, limitHours } = await storageLog(now);
  const overdue = rows.filter((row) => row.overdue);
  if (!overdue.length) return 0;
  const flagged = await db.auditLog.findMany({
    where: { action: "STORAGE_FLAG", entityId: { in: overdue.map((row) => row.id) } },
    select: { entityId: true },
  });
  const done = new Set(flagged.map((row) => row.entityId));
  const fresh = overdue.filter((row) => !done.has(row.id));
  if (fresh.length) {
    await db.auditLog.createMany({
      data: fresh.map((row) => ({
        action: "STORAGE_FLAG",
        entity: "storage",
        entityId: row.id,
        meta: { date: row.day, category: row.category.code, overdueGrams: row.overdueGrams, limitHours },
      })),
    });
  }
  return fresh.length;
}

export function startStorageFlagJob() {
  const run = () => flagOverdueStorage().catch((error) => console.error("Storage check failed", error));
  setTimeout(run, 60_000).unref();
  setInterval(run, HOUR_MS).unref();
}

import { db } from "@/lib/db";

export const AUDIT_PAGE = 100;

export async function auditEntries(before?: Date) {
  return db.auditLog.findMany({
    where: before ? { at: { lt: before } } : {},
    include: { actor: { select: { name: true } } },
    orderBy: { at: "desc" },
    take: AUDIT_PAGE,
  });
}

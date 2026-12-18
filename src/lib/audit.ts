import type { Prisma } from "@prisma/client";

export function audit(
  tx: Prisma.TransactionClient,
  actorUserId: string | null,
  action: string,
  entity: string,
  entityId: string | null,
  meta?: Prisma.InputJsonValue,
) {
  return tx.auditLog.create({ data: { actorUserId, action, entity, entityId, meta } });
}

import { readBody, withRole } from "@/lib/api";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { findPickups } from "@/lib/logs";
import { assertCorrectable, assertNotFuture } from "@/lib/records";
import { STORED_CATEGORIES, type StoredCategory } from "@/lib/storage";
import { pickupSchema } from "@/lib/validation";

export const GET = withRole(["OFFICER"], () => findPickups());

export const POST = withRole(["OFFICER"], async ({ request, user }) => {
  const input = await readBody(request, pickupSchema);
  assertNotFuture(input.at);

  return db.$transaction(async (tx) => {
    if (input.correctsId) {
      const target = await tx.pickup.findUnique({
        where: { id: input.correctsId },
        include: { correctedBy: { select: { id: true } } },
      });
      assertCorrectable(user.role, target);
    }
    const categories = await tx.category.findMany({ where: { code: { in: [...STORED_CATEGORIES] } } });
    const lines = categories.flatMap((category) => {
      const grams = input[category.code as StoredCategory];
      return grams === undefined ? [] : [{ categoryId: category.id, gramsCollected: grams }];
    });
    const pickup = await tx.pickup.create({
      data: {
        dateTime: input.at,
        vehicleNo: input.vehicleNo,
        driverName: input.driverName,
        collectorName: input.collectorName,
        notes: input.notes,
        signedById: user.id,
        correctsId: input.correctsId,
        correctionReason: input.correctsId ? input.reason : null,
        cancelled: input.cancelled,
        lines: { create: lines },
      },
    });
    await audit(tx, user.id, input.correctsId ? "CORRECT" : "RECORD", "pickup", pickup.id);
    return { id: pickup.id };
  });
});

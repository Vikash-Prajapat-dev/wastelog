import { Prisma } from "@prisma/client";

import { ApiError, readBody, withRole } from "@/lib/api";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { correctionSchema } from "@/lib/validation";

const alreadyCorrected = () =>
  new ApiError(409, "ALREADY_CORRECTED", "This entry already has a correction");

// The original stays as it was. The correction keeps its ward and time of
// weighing, so it counts on the same day.
export const POST = withRole(["OFFICER"], async ({ request, user, params }) => {
  const input = await readBody(request, correctionSchema);

  try {
    return await db.$transaction(async (tx) => {
      const original = await tx.wasteEntry.findUnique({
        where: { id: params.id },
        include: { correctedBy: { select: { id: true } } },
      });
      if (!original) throw new ApiError(404, "NOT_FOUND", "Entry not found");
      if (original.correctedBy) throw alreadyCorrected();

      if (input.categoryId !== original.categoryId) {
        const category = await tx.category.findUnique({ where: { id: input.categoryId } });
        if (!category?.active) throw new ApiError(400, "INACTIVE", "That category is not in use");
      }

      const correction = await tx.wasteEntry.create({
        data: {
          wardId: original.wardId,
          categoryId: input.categoryId,
          grams: input.grams,
          bags: input.bags,
          at: original.at,
          enteredById: user.id,
          correctsEntryId: original.id,
          correctionReason: input.reason,
        },
      });
      await audit(tx, user.id, "CORRECT", "waste_entry", original.id, { correctionId: correction.id });
      return correction;
    });
  } catch (error) {
    // Two corrections of the same entry at once: the unique index lets one in.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw alreadyCorrected();
    }
    throw error;
  }
});

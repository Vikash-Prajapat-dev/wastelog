import { Prisma } from "@prisma/client";

import { ApiError, readBody, withRole } from "@/lib/api";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { ENTRY_ROLES, findEntries, scopeWard, toRollup } from "@/lib/entries";
import { effectiveEntries, shiftRange, totalGrams } from "@/lib/totals";
import { signOffSchema } from "@/lib/validation";

// Signing off records what the shift added up to. It does not lock the shift:
// later entries and corrections still count and are shown against it.
export const POST = withRole(ENTRY_ROLES, async ({ request, user }) => {
  const input = await readBody(request, signOffSchema);
  const wardId = scopeWard(user, input.wardId);
  if (!wardId) throw new ApiError(400, "VALIDATION_ERROR", "Choose a ward");

  const range = shiftRange(input.date, input.shift);
  if (range.from > new Date()) throw new ApiError(400, "NOT_STARTED", "That shift has not started");

  const entries = (await findEntries(range, wardId)).map(toRollup);

  try {
    return await db.$transaction(async (tx) => {
      const signOff = await tx.shiftSignOff.create({
        data: {
          wardId,
          date: new Date(`${input.date}T00:00:00Z`),
          shift: input.shift,
          signedById: user.id,
          entryCount: effectiveEntries(entries).length,
          totalGrams: totalGrams(entries),
        },
      });
      await audit(tx, user.id, "SIGN_OFF", "shift", signOff.id);
      return signOff;
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new ApiError(409, "ALREADY_SIGNED", "This shift is already signed off");
    }
    throw error;
  }
});

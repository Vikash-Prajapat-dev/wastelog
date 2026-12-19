import { z } from "zod";

import { ApiError, readBody, withRole } from "@/lib/api";
import { db } from "@/lib/db";
import { ENTRY_ROLES, findEntries, scopeWard } from "@/lib/entries";
import { istDate, istDayRange } from "@/lib/totals";
import { entryCreateSchema } from "@/lib/validation";

/** One IST day of entries, today unless `date` is given. */
export const GET = withRole(ENTRY_ROLES, async ({ request, user }) => {
  const query = new URL(request.url).searchParams;
  const date = z.object({ date: z.iso.date() }).parse({ date: query.get("date") || istDate(new Date()) }).date;
  return findEntries(istDayRange(date), scopeWard(user, query.get("wardId")));
});

export const POST = withRole(ENTRY_ROLES, async ({ request, user }) => {
  const input = await readBody(request, entryCreateSchema);
  const wardId = scopeWard(user, input.wardId);
  if (!wardId) throw new ApiError(400, "VALIDATION_ERROR", "Choose a ward");

  const [ward, category] = await Promise.all([
    db.ward.findUnique({ where: { id: wardId } }),
    db.category.findUnique({ where: { id: input.categoryId } }),
  ]);
  if (!ward?.active || !category?.active) {
    throw new ApiError(400, "INACTIVE", "That ward or category is not in use");
  }

  // The time of weighing is the server's clock, so it cannot be backdated.
  return db.wasteEntry.create({
    data: {
      wardId,
      categoryId: category.id,
      grams: input.grams,
      bags: input.bags,
      at: new Date(),
      enteredById: user.id,
    },
  });
});

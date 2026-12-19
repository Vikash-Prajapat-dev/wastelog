import { ApiError, readBody, withRole } from "@/lib/api";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { STORED_CATEGORIES } from "@/lib/storage";
import { storageLog } from "@/lib/storage-log";
import { istDate } from "@/lib/totals";
import { storageSchema } from "@/lib/validation";

export const GET = withRole(["OFFICER", "ADMIN"], () => storageLog());

export const POST = withRole(["OFFICER", "ADMIN"], async ({ request, user }) => {
  const input = await readBody(request, storageSchema);
  if (input.date > istDate(new Date())) {
    throw new ApiError(400, "VALIDATION_ERROR", "The date is in the future");
  }

  return db.$transaction(async (tx) => {
    const categories = await tx.category.findMany({ where: { code: { in: [...STORED_CATEGORIES] } } });
    const data = categories.flatMap((category) => {
      const grams = input[category.code as (typeof STORED_CATEGORIES)[number]];
      return grams === undefined
        ? []
        : [{ date: new Date(`${input.date}T00:00:00Z`), categoryId: category.id, gramsStored: grams, recordedById: user.id }];
    });
    await tx.storageSnapshot.createMany({ data });
    await audit(tx, user.id, "RECORD", "storage", null, { date: input.date });
    return { recorded: data.length };
  });
});

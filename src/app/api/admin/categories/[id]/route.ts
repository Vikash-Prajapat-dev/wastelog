import { readBody, withRole } from "@/lib/api";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { categoryUpdateSchema } from "@/lib/validation";

export const PATCH = withRole(["ADMIN"], async ({ request, user, params }) => {
  const input = await readBody(request, categoryUpdateSchema);

  return db.$transaction(async (tx) => {
    const category = await tx.category.update({ where: { id: params.id }, data: input });
    await audit(tx, user.id, "UPDATE", "category", category.id);
    return category;
  });
});

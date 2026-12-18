import { readBody, withRole } from "@/lib/api";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { wardUpdateSchema } from "@/lib/validation";

export const PATCH = withRole(["ADMIN"], async ({ request, user, params }) => {
  const input = await readBody(request, wardUpdateSchema);

  return db.$transaction(async (tx) => {
    const ward = await tx.ward.update({ where: { id: params.id }, data: input });
    await audit(tx, user.id, "UPDATE", "ward", ward.id, { active: ward.active });
    return ward;
  });
});

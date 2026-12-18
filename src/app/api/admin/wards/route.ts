import { randomBytes } from "node:crypto";

import { readBody, withRole } from "@/lib/api";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { wardCreateSchema } from "@/lib/validation";

export const GET = withRole(["ADMIN"], () => db.ward.findMany({ orderBy: { name: "asc" } }));

export const POST = withRole(["ADMIN"], async ({ request, user }) => {
  const input = await readBody(request, wardCreateSchema);

  return db.$transaction(async (tx) => {
    const ward = await tx.ward.create({
      data: { ...input, qrCode: randomBytes(12).toString("base64url") },
    });
    await audit(tx, user.id, "CREATE", "ward", ward.id);
    return ward;
  });
});

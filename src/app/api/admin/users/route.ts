import { hash } from "bcryptjs";

import { readBody, withRole } from "@/lib/api";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { refuseInDemo } from "@/lib/demo";
import { publicUser } from "@/lib/users";
import { userCreateSchema } from "@/lib/validation";

export const GET = withRole(["ADMIN"], () =>
  db.user.findMany({ select: publicUser, orderBy: { name: "asc" } }),
);

export const POST = withRole(["ADMIN"], async ({ request, user }) => {
  refuseInDemo();
  const { password, wardId, ...input } = await readBody(request, userCreateSchema);
  const passwordHash = await hash(password, 12);

  return db.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: { ...input, wardId: input.role === "WARD" ? wardId : null, passwordHash },
      select: publicUser,
    });
    await audit(tx, user.id, "CREATE", "user", created.id, { role: created.role });
    return created;
  });
});

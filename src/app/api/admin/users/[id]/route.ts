import { hash } from "bcryptjs";

import { ApiError, readBody, withRole } from "@/lib/api";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { refuseInDemo } from "@/lib/demo";
import { publicUser } from "@/lib/users";
import { userUpdateSchema } from "@/lib/validation";

export const PATCH = withRole(["ADMIN"], async ({ request, user, params }) => {
  refuseInDemo();
  const { password, wardId, ...input } = await readBody(request, userUpdateSchema);
  const passwordHash = password ? await hash(password, 12) : undefined;

  return db.$transaction(
    async (tx) => {
      const current = await tx.user.findUnique({ where: { id: params.id } });
      if (!current) throw new ApiError(404, "NOT_FOUND", "User not found");

      const stopsBeingAdmin =
        current.role === "ADMIN" && current.active && (input.role !== "ADMIN" || !input.active);
      if (stopsBeingAdmin) {
        const otherAdmins = await tx.user.count({
          where: { role: "ADMIN", active: true, id: { not: current.id } },
        });
        if (otherAdmins === 0) {
          throw new ApiError(409, "LAST_ADMIN", "Keep at least one active admin");
        }
      }

      const updated = await tx.user.update({
        where: { id: current.id },
        data: {
          ...input,
          wardId: input.role === "WARD" ? wardId : null,
          ...(passwordHash ? { passwordHash, sessionVersion: { increment: 1 } } : {}),
        },
        select: publicUser,
      });
      await audit(tx, user.id, "UPDATE", "user", updated.id, {
        role: updated.role,
        active: updated.active,
        passwordReset: Boolean(passwordHash),
      });
      return updated;
    },
    // Two admins demoting each other at once must not both succeed.
    { isolationLevel: "Serializable" },
  );
});

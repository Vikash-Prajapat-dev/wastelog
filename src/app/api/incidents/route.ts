import { ApiError, readBody, withRole } from "@/lib/api";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { scopeWard } from "@/lib/entries";
import { findIncidents } from "@/lib/logs";
import { assertCorrectable, assertNotFuture } from "@/lib/records";
import { incidentSchema } from "@/lib/validation";

export const GET = withRole(["OFFICER", "WARD"], ({ user }) => findIncidents(scopeWard(user)));

export const POST = withRole(["OFFICER", "WARD"], async ({ request, user }) => {
  const input = await readBody(request, incidentSchema);
  assertNotFuture(input.at);
  const wardId = scopeWard(user, input.wardId) ?? null;

  return db.$transaction(async (tx) => {
    if (input.correctsId) {
      const target = await tx.incident.findUnique({
        where: { id: input.correctsId },
        include: { correctedBy: { select: { id: true } } },
      });
      assertCorrectable(user.role, target);
    }
    if (wardId) {
      const ward = await tx.ward.findUnique({ where: { id: wardId } });
      // A switched-off ward can still be named when an old record is corrected.
      if (!ward || (!ward.active && !input.correctsId)) {
        throw new ApiError(400, "INACTIVE", "That ward is switched off");
      }
    }
    const incident = await tx.incident.create({
      data: {
        at: input.at,
        wardId,
        kind: input.kind,
        staffRef: input.staffRef,
        description: input.description,
        actionTaken: input.actionTaken,
        reportedById: user.id,
        correctsId: input.correctsId,
        correctionReason: input.correctsId ? input.reason : null,
        cancelled: input.cancelled,
      },
    });
    await audit(tx, user.id, input.correctsId ? "CORRECT" : "RECORD", "incident", incident.id);
    return { id: incident.id };
  });
});

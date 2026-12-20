import { readBody, withRole } from "@/lib/api";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { findTrainings } from "@/lib/logs";
import { assertCorrectable, assertNotFuture } from "@/lib/records";
import { trainingSchema } from "@/lib/validation";

export const GET = withRole(["OFFICER"], () => findTrainings());

export const POST = withRole(["OFFICER"], async ({ request, user }) => {
  const input = await readBody(request, trainingSchema);
  assertNotFuture(new Date(`${input.date}T00:00:00+05:30`));

  return db.$transaction(async (tx) => {
    if (input.correctsId) {
      const target = await tx.training.findUnique({
        where: { id: input.correctsId },
        include: { correctedBy: { select: { id: true } } },
      });
      assertCorrectable(user.role, target);
    }
    const training = await tx.training.create({
      data: {
        date: new Date(`${input.date}T00:00:00Z`),
        topic: input.topic,
        trainer: input.trainer,
        attendeesCount: input.attendeesCount,
        notes: input.notes,
        correctsId: input.correctsId,
        correctionReason: input.correctsId ? input.reason : null,
        cancelled: input.cancelled,
      },
    });
    await audit(tx, user.id, input.correctsId ? "CORRECT" : "RECORD", "training", training.id);
    return { id: training.id };
  });
});

import { ApiError, readBody, withRole } from "@/lib/api";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { refuseInDemo } from "@/lib/demo";
import { hospitalSchema } from "@/lib/validation";

async function findHospital() {
  const hospital = await db.hospital.findFirst();
  if (!hospital) throw new ApiError(404, "NOT_FOUND", "Hospital profile not found");
  return hospital;
}

export const GET = withRole(["ADMIN"], () => findHospital());

export const PATCH = withRole(["ADMIN"], async ({ request, user }) => {
  refuseInDemo();
  const { storageLimitHours, retentionYears, ...profile } = await readBody(request, hospitalSchema);
  const { id } = await findHospital();

  return db.$transaction(async (tx) => {
    const hospital = await tx.hospital.update({
      where: { id },
      data: { ...profile, settings: { storageLimitHours, retentionYears } },
    });
    await audit(tx, user.id, "UPDATE", "hospital", id);
    return hospital;
  });
});

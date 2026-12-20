import { readBody, withRole } from "@/lib/api";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { INPUT_GROUPS } from "@/lib/form-iv";
import { annualReport } from "@/lib/report-data";
import { annualSchema, queryYear } from "@/lib/validation";

export const GET = withRole(["OFFICER", "ADMIN"], async ({ request }) => {
  const { year, rows, saved } = await annualReport(queryYear(request));
  return { year, rows, saved };
});

export const POST = withRole(["OFFICER", "ADMIN"], async ({ request, user }) => {
  const year = queryYear(request);
  const input: Record<string, string | Date | null> = await readBody(request, annualSchema);
  const pick = (...groups: string[]) =>
    Object.fromEntries(
      INPUT_GROUPS.filter((group) => groups.includes(group.key)).flatMap((group) =>
        group.fields.map(([key]) => [key, (input[key] as string | null) ?? null]),
      ),
    );
  const data = {
    treatmentJson: pick("storage"),
    recyclablesJson: pick("recyclables"),
    otherJson: { ...pick("occupier", "other"), certifiedPlace: input.certifiedPlace as string | null },
    certifiedBy: input.certifiedBy as string | null,
    certifiedOn: input.certifiedOn as Date | null,
  };

  return db.$transaction(async (tx) => {
    const row = await tx.annualReportData.upsert({ where: { year }, create: { year, ...data }, update: data });
    await audit(tx, user.id, "RECORD", "annual_report", row.id, { year });
    return { year };
  });
});

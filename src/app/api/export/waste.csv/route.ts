import { withRole } from "@/lib/api";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { csvEntries } from "@/lib/report-data";
import { wasteCsv } from "@/lib/reports";
import { csvResponse } from "@/lib/csv-response";
import { queryRange } from "@/lib/validation";

export const GET = withRole(["OFFICER", "ADMIN"], async ({ request, user }) => {
  const { from, to } = queryRange(request);
  const csv = wasteCsv(await csvEntries(from, to));
  await audit(db, user.id, "EXPORT", "waste", null, { from, to });
  return csvResponse(csv, `waste-${from}-to-${to}.csv`);
});

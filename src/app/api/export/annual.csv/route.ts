import { withRole } from "@/lib/api";
import { audit } from "@/lib/audit";
import { csvResponse } from "@/lib/csv-response";
import { db } from "@/lib/db";
import { annualReport } from "@/lib/report-data";
import { toCsv } from "@/lib/reports";
import { queryYear } from "@/lib/validation";

export const GET = withRole(["OFFICER", "ADMIN"], async ({ request, user }) => {
  const year = queryYear(request);
  const { rows, saved } = await annualReport(year);
  const csv = toCsv([
    ["Form IV annual report", `1 January ${year} to 31 December ${year}`],
    ["Check this against your state board's current form."],
    ["Sl. No", "Particulars", "Value 1", "Value 2", "Value 3"],
    ...rows.map((row) => [row.no, row.label, ...row.values]),
    ["", "Name of the Head of the Institution", saved.certifiedBy],
    ["", "Date", saved.certifiedOn],
    ["", "Place", saved.certifiedPlace],
  ]);
  await audit(db, user.id, "EXPORT", "annual_report", null, { year });
  return csvResponse(csv, `form-iv-${year}.csv`);
});

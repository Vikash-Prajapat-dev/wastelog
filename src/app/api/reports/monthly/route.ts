import { withRole } from "@/lib/api";
import { monthlyReport } from "@/lib/report-data";
import { queryYear } from "@/lib/validation";

export const GET = withRole(["OFFICER", "ADMIN"], ({ request }) => monthlyReport(queryYear(request)));

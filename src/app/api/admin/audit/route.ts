import { withRole } from "@/lib/api";
import { auditEntries } from "@/lib/audit-data";

export const GET = withRole(["ADMIN"], () => auditEntries());

import { withRole } from "@/lib/api";
import { db } from "@/lib/db";

// No POST: the five categories are fixed by the rules; only labels and colours change.
export const GET = withRole(["ADMIN"], () => db.category.findMany({ orderBy: { code: "asc" } }));

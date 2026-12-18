import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/session";
import { needsSetup } from "@/lib/setup";

export const dynamic = "force-dynamic";

// Becomes the public landing page in Phase 6.
export default async function IndexPage() {
  if (await needsSetup()) redirect("/setup");
  redirect((await getCurrentUser()) ? "/home" : "/login");
}

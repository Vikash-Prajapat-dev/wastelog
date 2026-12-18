import { db } from "@/lib/db";

/** First-run setup is offered only on an empty installation, never on the public demo. */
export async function needsSetup(): Promise<boolean> {
  if (process.env.DEMO_MODE === "true") return false;
  const [hospitals, users] = await Promise.all([db.hospital.count(), db.user.count()]);
  return hospitals === 0 && users === 0;
}

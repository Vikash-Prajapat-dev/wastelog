// The public demo's nightly reset. It EMPTIES EVERY TABLE and fills the database
// with the invented hospital again, so it must never run against a real register.
import { hash } from "bcryptjs";

import { ApiError } from "@/lib/api";
import { db } from "@/lib/db";
import { demoPassword, isDemo } from "@/lib/demo";

import { DEMO_HOSPITAL, seedDemo } from "../../prisma/seed-demo";

/** Every table of the schema. The migration history is kept. */
export const DEMO_TABLES = [
  "hospital",
  "users",
  "wards",
  "categories",
  "waste_entries",
  "storage_snapshots",
  "shift_sign_offs",
  "pickups",
  "pickup_lines",
  "incidents",
  "trainings",
  "annual_report_data",
  "audit_log",
] as const;

export async function resetDemo(now = new Date()) {
  if (!isDemo()) throw new ApiError(403, "FORBIDDEN", "Only the public demo can be reset");
  const passwordHash = await hash(demoPassword(), 12);

  // One transaction: visitors see the old demo or the new one, and a failure changes nothing.
  return db.$transaction(
    async (tx) => {
      // A second lock, in case DEMO_MODE is ever set on a hospital's own install.
      const hospital = await tx.hospital.findFirst();
      const isDemoData =
        hospital === null
          ? (await tx.user.count()) === 0
          : hospital.name === DEMO_HOSPITAL.name && hospital.authorisationNo === DEMO_HOSPITAL.authorisationNo;
      if (!isDemoData) throw new ApiError(403, "FORBIDDEN", "This database is not the demo's, so nothing was changed");

      // TRUNCATE is not stopped by the append-only triggers, which guard rows.
      // The names come from the list above, never from a request.
      const tables = DEMO_TABLES.map((name) => `"${name}"`).join(", ");
      await tx.$executeRawUnsafe(`TRUNCATE TABLE ${tables} RESTART IDENTITY CASCADE`);
      return seedDemo(tx, now, passwordHash);
    },
    { timeout: 55_000 },
  );
}

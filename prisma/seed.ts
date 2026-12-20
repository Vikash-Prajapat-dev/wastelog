import { PrismaClient } from "@prisma/client";
import { hash } from "bcryptjs";

import { seedDemo } from "./seed-demo";

const db = new PrismaClient();

const PASSWORD = process.env.SEED_PASSWORD || "wastelog-demo";

async function main() {
  if ((await db.hospital.count()) > 0) {
    console.log("A hospital already exists. Nothing was changed.");
    return;
  }

  const passwordHash = await hash(PASSWORD, 12);
  const made = await db.$transaction((tx) => seedDemo(tx, new Date(), passwordHash), { timeout: 120_000 });

  console.log(`Seeded demo hospital: ${made.entries} entries, ${made.pickups} pick-ups.`);
  console.log(`Admin 9000000001, officer 9000000002, ward staff from 9000000003.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());

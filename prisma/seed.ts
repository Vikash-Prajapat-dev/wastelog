import { PrismaClient } from "@prisma/client";
import { hash } from "bcryptjs";

import {
  DEMO_WARDS,
  buildDemoActivity,
  daysBefore,
  startOfIstDay,
  type CategoryCode,
} from "./demo-data";
import { DEFAULT_CATEGORIES } from "./default-categories";

const db = new PrismaClient();

const PASSWORD = process.env.SEED_PASSWORD || "wastelog-demo";
const BATCH = 1000;

function required<T>(value: T | undefined, what: string): T {
  if (value === undefined) throw new Error(`Seed data is missing ${what}`);
  return value;
}

async function main() {
  if ((await db.hospital.count()) > 0) {
    console.log("A hospital already exists. Nothing was changed.");
    return;
  }

  const now = new Date();
  const passwordHash = await hash(PASSWORD, 12);
  const { entries, pickups } = buildDemoActivity(now);

  await db.$transaction(
    async (tx) => {
      await tx.hospital.create({
        data: {
          name: "Sunrise Demo Hospital",
          address: "12 Example Road, Demo Nagar",
          beds: 120,
          authorisationNo: "DEMO-BMW-0001",
          authValidTo: new Date(Date.UTC(now.getUTCFullYear() + 2, 2, 31)),
          cbwtfName: "Demo Waste Treatment Services",
          cbwtfContact: "Demo contact",
        },
      });

      const categories = new Map<CategoryCode, string>();
      for (const category of DEFAULT_CATEGORIES) {
        const row = await tx.category.create({ data: category });
        categories.set(category.code, row.id);
      }
      const categoryId = (code: CategoryCode) => required(categories.get(code), `category ${code}`);

      const wardIds: string[] = [];
      for (const { name, kind, qrCode } of DEMO_WARDS) {
        const row = await tx.ward.create({ data: { name, kind, qrCode } });
        wardIds.push(row.id);
      }

      await tx.user.create({
        data: { name: "Demo Admin", phone: "9000000001", passwordHash, role: "ADMIN" },
      });
      const officer = await tx.user.create({
        data: { name: "Demo BMW Officer", phone: "9000000002", passwordHash, role: "OFFICER" },
      });

      const staffIds: string[] = [];
      for (const [index, wardId] of wardIds.entries()) {
        const ward = required(DEMO_WARDS[index], "ward");
        const row = await tx.user.create({
          data: {
            name: `${ward.name} staff`,
            phone: String(9000000003 + index),
            passwordHash,
            role: "WARD",
            wardId,
          },
        });
        staffIds.push(row.id);
      }

      const entryIds = entries.map((_, index) => `demo-entry-${index + 1}`);
      const rows = entries.map((entry, index) => ({
        id: required(entryIds[index], "entry id"),
        wardId: required(wardIds[entry.wardIndex], "ward id"),
        categoryId: categoryId(entry.category),
        grams: entry.grams,
        bags: entry.bags,
        at: entry.at,
        createdAt: entry.at,
        enteredById:
          entry.corrects === undefined ? required(staffIds[entry.wardIndex], "staff id") : officer.id,
        correctsEntryId:
          entry.corrects === undefined ? null : required(entryIds[entry.corrects], "target id"),
        correctionReason: entry.reason ?? null,
      }));
      for (let start = 0; start < rows.length; start += BATCH) {
        await tx.wasteEntry.createMany({ data: rows.slice(start, start + BATCH) });
      }

      // Day-end storage for the last ten days: each day's own waste, except one
      // day where older red waste was left behind, to show the flag.
      const snapshots = [];
      for (let ago = 1; ago <= 10; ago++) {
        const from = startOfIstDay(now) - ago * 86_400_000;
        const corrected = new Set(entries.map((entry) => entry.corrects));
        const generatedOn = (code: CategoryCode, start: number) =>
          entries.reduce(
            (sum, entry, index) =>
              !corrected.has(index) && entry.category === code &&
              entry.at.getTime() >= start && entry.at.getTime() < start + 86_400_000
                ? sum + entry.grams
                : sum,
            0,
          );
        for (const code of ["YELLOW", "RED", "WHITE", "BLUE"] as const) {
          let grams = generatedOn(code, from);
          if (ago === 3 && code === "RED") {
            grams += generatedOn(code, from - 86_400_000) + generatedOn(code, from - 2 * 86_400_000);
          }
          snapshots.push({
            date: new Date(from + 330 * 60_000),
            categoryId: categoryId(code),
            gramsStored: grams,
            recordedById: officer.id,
          });
        }
      }
      await tx.storageSnapshot.createMany({ data: snapshots });

      for (const pickup of pickups) {
        await tx.pickup.create({
          data: {
            dateTime: pickup.at,
            vehicleNo: "DEMO-01-AB-1234",
            driverName: "Demo Driver",
            collectorName: "Demo Collector",
            signedById: officer.id,
            lines: {
              create: pickup.lines.map((line) => ({
                categoryId: categoryId(line.category),
                gramsCollected: line.grams,
              })),
            },
          },
        });
      }

      await tx.incident.createMany({
        data: [
          {
            at: daysBefore(now, 290, 10),
            wardId: wardIds[0],
            kind: "NEEDLE_STICK",
            staffRef: "EMP-014",
            description: "Needle stick while recapping a syringe.",
            actionTaken: "Wound washed, reported, post-exposure protocol followed.",
            reportedById: officer.id,
          },
          {
            at: daysBefore(now, 180, 15),
            wardId: wardIds[5],
            kind: "SPILL",
            description: "Sample container spilled on the floor.",
            actionTaken: "Spill kit used and area disinfected.",
            reportedById: officer.id,
          },
          {
            at: daysBefore(now, 95, 9),
            wardId: wardIds[1],
            kind: "MIXING_ERROR",
            description: "Gloves found in the general waste bin.",
            actionTaken: "Bag treated as bio-medical waste and staff briefed.",
            reportedById: officer.id,
          },
          {
            at: daysBefore(now, 20, 12),
            wardId: wardIds[4],
            kind: "SHARPS_INJURY",
            staffRef: "EMP-031",
            description: "Cut from a scalpel blade during clean-up.",
            actionTaken: "First aid given and incident reviewed with the team.",
            reportedById: officer.id,
          },
        ],
      });

      const today = new Date(startOfIstDay(now) + 330 * 60_000);
      const trainingDay = (days: number) => new Date(today.getTime() - days * 86_400_000);
      await tx.training.createMany({
        data: [
          { date: trainingDay(320), topic: "Segregation at source", trainer: "Demo BMW Officer", attendeesCount: 34 },
          { date: trainingDay(230), topic: "Sharps handling", trainer: "Demo BMW Officer", attendeesCount: 27 },
          { date: trainingDay(140), topic: "Spill management", trainer: "Demo Trainer", attendeesCount: 22 },
          { date: trainingDay(45), topic: "Induction for new staff", trainer: "Demo Trainer", attendeesCount: 12 },
        ],
      });
    },
    { timeout: 120_000 },
  );

  console.log(`Seeded demo hospital: ${entries.length} entries, ${pickups.length} pick-ups.`);
  console.log(`Admin 9000000001, officer 9000000002, ward staff from 9000000003.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());

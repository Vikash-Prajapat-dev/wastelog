import { hash } from "bcryptjs";
import { NextResponse } from "next/server";

import { ApiError, readBody, toErrorResponse } from "@/lib/api";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { needsSetup } from "@/lib/setup";
import { setupSchema } from "@/lib/validation";
import { DEFAULT_CATEGORIES } from "../../../../prisma/default-categories";

// The one write route without a role check: no user exists yet. It refuses
// as soon as a hospital or user is there, and a unique index stops a race.
export async function POST(request: Request) {
  try {
    const closed = new ApiError(409, "SETUP_DONE", "Setup is already complete");
    if (!(await needsSetup())) throw closed;

    const input = await readBody(request, setupSchema);
    const passwordHash = await hash(input.password, 12);

    await db.$transaction(async (tx) => {
      await tx.hospital.create({
        data: { name: input.hospitalName, address: input.address, beds: input.beds },
      });
      for (const category of DEFAULT_CATEGORIES) {
        await tx.category.upsert({ where: { code: category.code }, create: category, update: {} });
      }
      const admin = await tx.user.create({
        data: { name: input.adminName, phone: input.phone, passwordHash, role: "ADMIN" },
      });
      await audit(tx, admin.id, "SETUP", "hospital", null);
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return toErrorResponse(error);
  }
}

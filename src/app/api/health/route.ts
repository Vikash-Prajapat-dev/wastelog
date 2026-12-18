import { NextResponse } from "next/server";

import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

// Public on purpose: Docker and uptime checks call it without a session.
// It reports up/down only and exposes no records.
export async function GET() {
  try {
    await db.$queryRaw`SELECT 1`;
    return NextResponse.json({ status: "ok", database: "up" });
  } catch (error) {
    console.error("Health check: database unreachable", error);
    return NextResponse.json(
      { error: { code: "DB_UNAVAILABLE", message: "Database is unreachable" } },
      { status: 503 },
    );
  }
}

import { timingSafeEqual } from "node:crypto";

import { NextResponse } from "next/server";

import { ApiError, toErrorResponse } from "@/lib/api";
import { isDemo } from "@/lib/demo";
import { resetDemo } from "@/lib/demo-reset";

export const maxDuration = 60;

/**
 * Called every night by the host's scheduler, which has no user to sign in, so
 * it proves itself with CRON_SECRET in place of a role.
 */
export async function GET(request: Request) {
  try {
    // Outside the demo this route does not exist.
    if (!isDemo()) throw new ApiError(404, "NOT_FOUND", "Not found");

    const secret = process.env.CRON_SECRET ?? "";
    const expected = Buffer.from(`Bearer ${secret}`);
    const sent = Buffer.from(request.headers.get("authorization") ?? "");
    const allowed = secret.length >= 16 && sent.length === expected.length && timingSafeEqual(sent, expected);
    if (!allowed) throw new ApiError(401, "UNAUTHENTICATED", "Not allowed");

    return NextResponse.json({ reset: true, ...(await resetDemo()) });
  } catch (error) {
    return toErrorResponse(error);
  }
}

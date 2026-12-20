import { Prisma, type Role } from "@prisma/client";
import { NextResponse } from "next/server";
import { z, ZodError } from "zod";

import { getCurrentUser, type CurrentUser } from "@/lib/session";

type Status = 400 | 401 | 403 | 404 | 409 | 429;

export class ApiError extends Error {
  constructor(
    readonly status: Status,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

function errorResponse(status: number, code: string, message: string, fields?: string[]) {
  return NextResponse.json({ error: { code, message, fields } }, { status });
}

export function toErrorResponse(error: unknown) {
  if (error instanceof ApiError) return errorResponse(error.status, error.code, error.message);
  if (error instanceof ZodError) {
    const fields = [...new Set(error.issues.map((issue) => issue.path.join(".")))];
    return errorResponse(400, "VALIDATION_ERROR", `Check these fields: ${fields.join(", ")}`, fields);
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") return errorResponse(409, "DUPLICATE", "That value is already in use");
    if (error.code === "P2025") return errorResponse(404, "NOT_FOUND", "Record not found");
    if (error.code === "P2003") return errorResponse(400, "BAD_REFERENCE", "Linked record not found");
    if (error.code === "P2034") return errorResponse(409, "CONFLICT", "Please try again");
  }
  console.error(error);
  return errorResponse(500, "SERVER_ERROR", "Something went wrong");
}

/**
 * Parses a JSON body. Requiring the JSON content type means another site
 * cannot post here with a plain HTML form.
 */
export async function readBody<T extends z.ZodType>(request: Request, schema: T): Promise<z.output<T>> {
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    throw new ApiError(400, "BAD_REQUEST", "Send JSON");
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new ApiError(400, "BAD_REQUEST", "Send JSON");
  }
  return schema.parse(body);
}

type RouteContext = { params: Promise<Record<string, string>> };

/** Every signed-in API route goes through this: the role is checked before the handler runs. */
export function withRole(
  roles: readonly Role[],
  handler: (args: {
    request: Request;
    user: CurrentUser;
    params: Record<string, string>;
  }) => Promise<unknown>,
) {
  return async (request: Request, context: RouteContext) => {
    try {
      const user = await getCurrentUser();
      if (!user) throw new ApiError(401, "UNAUTHENTICATED", "Sign in first");
      if (!roles.includes(user.role)) {
        throw new ApiError(403, "FORBIDDEN", "Your role cannot do this");
      }
      const params = (await context?.params) ?? {};
      const result = await handler({ request, user, params });
      // A handler may build its own response, for a file download.
      return result instanceof Response ? result : NextResponse.json(result);
    } catch (error) {
      return toErrorResponse(error);
    }
  };
}

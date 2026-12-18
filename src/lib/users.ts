import type { Prisma } from "@prisma/client";

/** What the API returns for a user. The password hash never leaves the server. */
export const publicUser = {
  id: true,
  name: true,
  phone: true,
  role: true,
  wardId: true,
  active: true,
} satisfies Prisma.UserSelect;
